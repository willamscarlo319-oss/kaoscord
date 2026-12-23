package app.kaoscord.xposed.tweaks

import android.app.AlertDialog
import android.util.AtomicFile
import android.widget.Toast
import androidx.core.util.writeBytes
import app.kaoscord.logger
import app.kaoscord.reloadApp
import app.kaoscord.xposed.*
import app.kaoscord.xposed.tweaks.base.withAppActivity
import app.kaoscord.xposed.tweaks.plugins.internal.showRecoveryAlert
import kotlinx.coroutines.*
import kotlinx.serialization.Serializable
import java.io.File
import kotlin.time.Duration.Companion.seconds

@Serializable
data class CustomLoadUrl(val enabled: Boolean = false, val url: String = "", val manifestUrl: String = "")

@Serializable
data class LoaderConfig(val customLoadUrl: CustomLoadUrl = CustomLoadUrl())

object DevLoader {
    private val TIMEOUT = 10.seconds
    private val TIMEOUT_CACHED = 5.seconds
    private const val ETAG_PATH = "etag.txt"
    private const val CONFIG_PATH = "loader.json"

    private val log = logger("devLoader")
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @Volatile
    private var config = LoaderConfig()
    private lateinit var bundle: File
    private lateinit var manifest: File
    private lateinit var etag: File
    private lateinit var configFile: File
    private lateinit var preloadsDir: File

    private val downloadReady = CompletableDeferred<Unit>()

    private val customLoadUrl get() = config.customLoadUrl.takeIf { it.enabled && it.url.isNotEmpty() }

    internal fun init(dataDir: String) {
        val cacheDir = File(dataDir, KaosCordConstants.CACHE_DIR).apply { mkdirs() }
        val filesDir = File(dataDir, KaosCordConstants.FILES_DIR).apply { mkdirs() }

        bundle = File(cacheDir, KaosCordConstants.MAIN_SCRIPT_FILE)
        manifest = File(cacheDir, KaosCordConstants.BUNDLE_MANIFEST_FILE)
        etag = File(cacheDir, ETAG_PATH)
        configFile = File(filesDir, CONFIG_PATH)
        preloadsDir = File(filesDir, KaosCordConstants.PRELOADS_DIR).apply { mkdirs() }

        config = runCatching {
            if (configFile.exists()) {
                KaosCordJson.decodeFromString<LoaderConfig>(configFile.readText())
            } else {
                LoaderConfig()
            }
        }.getOrDefault(LoaderConfig())
    }

    fun awaitBundle(): File? {
        if (customLoadUrl == null) return null

        runBlocking {
            try {
                withTimeout(TIMEOUT) { downloadReady.await() }
            } catch (e: Throwable) {
                e.rethrowIfCancelled()
                log.w("Bundle download did not complete", e)
            }
        }

        return bundle.takeIf { it.exists() && it.length() > 0 }
    }

    fun readBundleManifest(): String? {
        if (customLoadUrl == null) return null
        return manifest.takeIf { it.exists() }?.readText()
    }

    fun preloads(): List<File> = preloadsDir.walk().filter { it.isFile }.sorted().toList()

    val recoveryOptions: List<Pair<String, () -> Unit>> = listOf(
        "Excluir o pacote baixado" to {
            if (bundle.exists()) bundle.delete()
            reloadApp()
        },
        "Redefinir a configuração do carregador" to {
            if (configFile.exists()) configFile.delete()
            reloadApp()
        },
    )

    fun downloadScript(userInitiated: Boolean = false, showDialog: Boolean = true): Job = scope.launch {
        try {
            val custom = customLoadUrl ?: return@launch
            log.i("Fetching JS bundle from: ${custom.url}")

            val result = httpClient.getWithETag(
                url = custom.url,
                etag = if (etag.exists() && bundle.exists()) etag.readText() else null,
                timeoutMillis = if (userInitiated) {
                    null
                } else if (bundle.exists()) {
                    TIMEOUT_CACHED.inWholeMilliseconds
                } else {
                    TIMEOUT.inWholeMilliseconds
                },
            )

            when (result) {
                is ETagFetchResult.Fetched -> {
                    AtomicFile(bundle).writeBytes(result.bytes)
                    result.etag?.let(etag::writeText) ?: etag.delete()

                    log.i("Bundle updated (${result.bytes.size} bytes)")

                    downloadManifest(custom.manifestUrl)

                    if (showDialog) {
                        if (userInitiated) showSuccessDialog() else showUpdateDialog()
                    }
                }

                ETagFetchResult.NotModified -> log.i("Server responded with 304, no changes")
            }
        } catch (e: Throwable) {
            log.e("Failed to download script", e)
            showErrorDialog(e)
        } finally {
            downloadReady.complete(Unit)
        }
    }

    private suspend fun downloadManifest(manifestUrl: String) {
        if (manifestUrl.isEmpty()) return

        try {
            val result = httpClient.getWithETag(url = manifestUrl, etag = null, timeoutMillis = null)
            if (result is ETagFetchResult.Fetched) {
                AtomicFile(manifest).writeBytes(result.bytes)
                log.i("Bundle manifest updated (${result.bytes.size} bytes)")
            }
        } catch (e: Throwable) {
            e.rethrowIfCancelled()
            log.w("Failed to download bundle manifest", e)
        }
    }

    private fun showUpdateDialog() = withAppActivity { activity ->
        activity.runOnUiThread {
            AlertDialog.Builder(activity)
                .setTitle("Atualização do KaosCord baixada")
                .setMessage("É preciso recarregar para aplicar as mudanças.")
                .setPositiveButton("Recarregar") { d, _ ->
                    reloadApp()
                    d.dismiss()
                }
                .setNegativeButton("Depois") { d, _ -> d.dismiss() }
                .show()
        }
    }

    private fun showSuccessDialog() = withAppActivity { activity ->
        activity.runOnUiThread {
            AlertDialog.Builder(activity)
                .setTitle("KaosCord atualizado")
                .setMessage("É preciso recarregar para aplicar as mudanças.")
                .setPositiveButton("Recarregar") { d, _ ->
                    reloadApp()
                    d.dismiss()
                }
                .setNegativeButton("Depois") { d, _ -> d.dismiss() }
                .show()
        }
    }

    private fun showErrorDialog(e: Throwable) = withAppActivity { activity ->
        activity.runOnUiThread {
            AlertDialog.Builder(activity)
                .setTitle("Falha ao atualizar o KaosCord")
                .setMessage(
                    """
                    Não foi possível baixar o pacote de desenvolvimento.

                    Erro: ${e.message ?: e.stackTraceToString()}
                    """.trimIndent(),
                )
                .setNegativeButton("Fechar") { d, _ -> d.dismiss() }
                .setPositiveButton("Tentar de novo") { d, _ ->
                    downloadScript(userInitiated = true)
                    Toast.makeText(activity, "Tentando baixar de novo em segundo plano...", Toast.LENGTH_SHORT).show()
                    d.dismiss()
                }
                .setNeutralButton("Recuperação") { d, _ ->
                    showRecoveryAlert(activity)
                    d.dismiss()
                }
                .show()
        }
    }
}

val devLoader by tweak {
    DevLoader.init(appInfo.dataDir)

    withAppContext {
        DevLoader.downloadScript(userInitiated = false, showDialog = false)
    }
}
