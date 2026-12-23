package app.kaoscord.xposed.tweaks.plugins.external

import android.app.Activity
import android.content.Intent
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.Version
import app.kaoscord.plugins.external.ExternalManifest
import app.kaoscord.plugins.external.StagedPlugin
import app.kaoscord.plugins.external.applyStagedPlugin
import app.kaoscord.plugins.external.discardStagedPlugin
import app.kaoscord.plugins.external.stagePluginZip
import app.kaoscord.plugins.pluginLog
import app.kaoscord.xposed.*
import app.kaoscord.xposed.api.HostScope
import app.kaoscord.xposed.tweaks.plugins.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import okio.source
import java.util.*

private const val PICK_ZIP_REQUEST_CODE = 0x5256

private const val CONFIRM_TMP_PREFIX = ".confirm-"

@Volatile
private var pickZipHooked = false

@Volatile
private var pendingPick: ((Activity, android.net.Uri) -> Unit)? = null

internal class InstallPrompt(val token: String, val manifest: ExternalManifest, val replaces: Version?)

internal sealed class InstallResult {
    class New(val factory: PluginFactory) : InstallResult()

    class Updated(val manifest: ExternalManifest, val version: Version) : InstallResult()
}

private val pendingInstalls = mutableMapOf<String, StagedPlugin>()

context(host: HostScope)
internal fun promptInstallPlugin(
    installedVersion: (String) -> Version?,
    requireInstallable: (String) -> Unit,
    onReady: (Result<InstallPrompt>) -> Unit,
) {
    if (!pickZipHooked) {
        pickZipHooked = true

        Activity::class.java.method(
            "onActivityResult",
            Int::class.javaPrimitiveType,
            Int::class.javaPrimitiveType,
            Intent::class.java,
        ).hook {
            after {
                if (args[0] as Int != PICK_ZIP_REQUEST_CODE) return@after

                val callback = pendingPick ?: return@after
                pendingPick = null

                val uri = (args[2] as? Intent)?.data
                if (args[1] as Int != Activity.RESULT_OK || uri == null) return@after

                callback(thisObject as Activity, uri)
            }
        }
    }

    pendingPick = { activity, uri ->
        pluginJobScope.launch(Dispatchers.IO) {
            val paths = pluginPaths(host.appInfo.dataDir)

            val result = runCatching {
                discardPendingInstalls(host.appInfo.dataDir)

                val token = UUID.randomUUID().toString()
                val input = activity.contentResolver.openInputStream(uri)
                    ?: throw PluginSystemError(PluginErrorCodes.STORAGE_FAILED, "Não foi possível abrir $uri")

                val staged = input.use { stream ->
                    stagePluginZip(paths, "$CONFIRM_TMP_PREFIX$token") { it.writeAll(stream.source()) }
                }

                try {
                    requireInstallable(staged.manifest.id)
                } catch (e: Throwable) {
                    discardStagedPlugin(paths, staged)
                    throw e
                }

                pendingInstalls[token] = staged
                InstallPrompt(token, staged.manifest, replaces = installedVersion(staged.manifest.id))
            }.onFailure { pluginLog.e("Failed to stage plugin from $uri", it) }

            onReady(result)
        }
    }

    host.withAppActivity { activity ->
        activity.startActivityForResult(
            Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "application/zip"
            },
            PICK_ZIP_REQUEST_CODE,
        )
    }
}

internal fun confirmPluginInstall(
    token: String,
    accepted: Boolean,
    dataDir: String,
    knownManifests: Map<String, PluginManifest>,
    isUpdate: (String) -> Boolean,
): InstallResult? {
    val paths = pluginPaths(dataDir)
    val staged = pendingInstalls.remove(token)
    if (staged == null || !accepted) {
        staged?.let { discardStagedPlugin(paths, it) }
        return null
    }

    val dir = try {
        applyStagedPlugin(paths, staged)
    } catch (e: Throwable) {
        discardStagedPlugin(paths, staged)
        throw e
    }

    return if (isUpdate(staged.manifest.id)) {
        InstallResult.Updated(staged.manifest, Version.parse(staged.manifest.version))
    } else {
        InstallResult.New(readExternalPluginDir(dir.toFile(), knownManifests))
    }
}

private fun discardPendingInstalls(dataDir: String) {
    val paths = pluginPaths(dataDir)
    for (staged in pendingInstalls.values) discardStagedPlugin(paths, staged)
    pendingInstalls.clear()
}
