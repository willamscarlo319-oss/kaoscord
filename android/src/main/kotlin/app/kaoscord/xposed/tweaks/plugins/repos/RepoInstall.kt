package app.kaoscord.xposed.tweaks.plugins.repos

import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.external.validate
import app.kaoscord.plugins.repos.ArtifactRequest
import app.kaoscord.plugins.repos.DownloadedArtifact
import app.kaoscord.plugins.repos.RepoInstallAction
import app.kaoscord.plugins.repos.installBegin
import app.kaoscord.plugins.repos.installSubmit
import app.kaoscord.xposed.httpClient
import app.kaoscord.xposed.refusedHttpsDowngradeTarget
import app.kaoscord.xposed.tweaks.plugins.*
import app.kaoscord.xposed.tweaks.plugins.external.parseExternalPluginDir
import app.kaoscord.xposed.tweaks.plugins.external.readParsedPlugin
import io.ktor.client.*
import io.ktor.client.call.*
import io.ktor.client.plugins.*
import io.ktor.client.request.*
import io.ktor.http.*

private const val DOWNLOAD_TIMEOUT = 60_000L

internal class InstallPlanResult(val fresh: List<PluginFactory>, val pending: List<RepoInstallAction>)

internal class DownloadProgress(val action: RepoInstallAction, val received: Long, val index: Int, val count: Int)

internal suspend fun executeInstallPlan(
    actions: List<RepoInstallAction>,
    dataDir: String,
    knownManifests: Map<String, PluginManifest>,
    isUpdate: (String) -> Boolean,
    isPendingReload: (String) -> Boolean,
    onProgress: (DownloadProgress) -> Unit = {},
): InstallPlanResult {
    if (actions.isEmpty()) return InstallPlanResult(emptyList(), emptyList())

    val requests = installBegin(actions)
    val downloads = requests.mapIndexed { i, request ->
        val emit = throttledProgress(request.action, i + 1, requests.size, onProgress)
        emit(0)
        val bytes = download(httpClient, request, emit)
        emit(request.size)
        DownloadedArtifact(request.action, bytes)
    }

    val applied = installSubmit(pluginPaths(dataDir), downloads, isUpdate, isPendingReload)

    val effectiveManifests = knownManifests + applied.associate { it.action.id to it.manifest.toPluginManifest() }
    return InstallPlanResult(
        fresh = applied.filterNot { it.deferred }
            .map { readParsedPlugin(parseExternalPluginDir(it.dir.toFile()), effectiveManifests) },
        pending = applied.filter { it.deferred }.map { it.action },
    )
}

private const val PROGRESS_INTERVAL_MS = 150L

private fun throttledProgress(
    action: RepoInstallAction,
    index: Int,
    count: Int,
    onProgress: (DownloadProgress) -> Unit,
): (Long) -> Unit {
    var lastTime = 0L
    var lastBytes = -1L
    val delta = (action.size / 10).coerceAtLeast(1)
    return { received ->
        val now = System.currentTimeMillis()
        if (received == 0L || received >= action.size ||
            now - lastTime >= PROGRESS_INTERVAL_MS || received - lastBytes >= delta
        ) {
            lastTime = now
            lastBytes = received
            onProgress(DownloadProgress(action, received, index, count))
        }
    }
}

private suspend fun download(client: HttpClient, request: ArtifactRequest, onReceived: (Long) -> Unit): ByteArray {
    val response = client.get(request.url) {
        timeout { requestTimeoutMillis = DOWNLOAD_TIMEOUT }
        onDownload { received, _ -> onReceived(received) }
    }

    response.refusedHttpsDowngradeTarget()?.let {
        throw PluginSystemError(
            PluginErrorCodes.INSTALL_FAILED,
            "Não foi possível baixar ${request.action.id}@${request.action.version}: " +
                "${request.url} redireciona para o endereço inseguro $it. O servidor deveria exigir HTTPS.",
        )
    }

    if (response.status != HttpStatusCode.OK) {
        throw PluginSystemError(
            PluginErrorCodes.INSTALL_FAILED,
            "Não foi possível baixar ${request.action.id}@${request.action.version}: ${response.status}",
        )
    }

    return response.body()
}
