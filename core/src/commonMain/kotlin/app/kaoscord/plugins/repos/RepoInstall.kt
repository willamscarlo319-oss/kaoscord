package app.kaoscord.plugins.repos

import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginPaths
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.Version
import app.kaoscord.plugins.external.ExternalManifest
import app.kaoscord.plugins.external.StagedPlugin
import app.kaoscord.plugins.external.applyStagedPlugin
import app.kaoscord.plugins.external.discardStagedPlugin
import app.kaoscord.plugins.external.stagePluginZip
import app.kaoscord.plugins.pluginLog
import kotlinx.coroutines.sync.Mutex
import okio.Path

private const val REPO_INSTALL_TMP_PREFIX = ".repo-install-"

val repoInstallMutex = Mutex()

class RepoInstallAction(
    val id: String,
    val version: Version,
    val url: String,
    val sha256: String,
    val size: Long,
    val repo: String,
    val channel: String,
    val hold: Boolean?,
)

class ArtifactRequest(val action: RepoInstallAction) {
    val url: String get() = action.url
    val size: Long get() = action.size
    val sha256: String get() = action.sha256
}

class DownloadedArtifact(val action: RepoInstallAction, val bytes: ByteArray)

class AppliedInstall(
    val action: RepoInstallAction,
    val dir: Path,
    val manifest: ExternalManifest,
    val deferred: Boolean,
)

fun parseRepoInstallAction(raw: Any?): RepoInstallAction {
    val map = raw as? Map<*, *>
        ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Era esperado um objeto de ação do plano")

    fun string(key: String) = map[key] as? String
        ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Falta '$key' na ação do plano")
    return RepoInstallAction(
        id = string("id"),
        version = Version.parse(string("version")),
        url = string("url"),
        sha256 = string("sha256"),
        size = (map["size"] as? Number)?.toLong()
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Falta 'size' na ação do plano"),
        repo = string("repo"),
        channel = (map["channel"] as? String) ?: REPO_CHANNEL_LATEST,
        hold = map["hold"] as? Boolean,
    )
}

fun installBegin(actions: List<RepoInstallAction>): List<ArtifactRequest> = actions.map(::ArtifactRequest)

fun verifyArtifact(action: RepoInstallAction, bytes: ByteArray) {
    if (bytes.size.toLong() != action.size) {
        throw PluginSystemError(
            PluginErrorCodes.INSTALL_VERIFY_FAILED,
            "O arquivo de ${action.id}@${action.version} tem ${bytes.size} bytes, mas o plano indica ${action.size}",
        )
    }

    val digest = sha256Hex(bytes)
    if (digest != action.sha256) {
        throw PluginSystemError(
            PluginErrorCodes.INSTALL_VERIFY_FAILED,
            "O hash do arquivo de ${action.id}@${action.version} não confere (recebido: $digest)",
        )
    }
}

fun installSubmit(
    paths: PluginPaths,
    downloads: List<DownloadedArtifact>,
    isUpdate: (String) -> Boolean,
    isPendingReload: (String) -> Boolean,
): List<AppliedInstall> {
    if (downloads.isEmpty()) return emptyList()

    val staged = mutableListOf<Pair<RepoInstallAction, StagedPlugin>>()
    try {
        for ((i, download) in downloads.withIndex()) {
            val action = download.action
            verifyArtifact(action, download.bytes)

            val plugin = stagePluginZip(paths, "$REPO_INSTALL_TMP_PREFIX$i") { it.write(download.bytes) }
            staged += action to plugin

            if (plugin.manifest.id != action.id || Version.parse(plugin.manifest.version) != action.version) {
                throw PluginSystemError(
                    PluginErrorCodes.INSTALL_MISMATCH,
                    "O manifesto do arquivo (${plugin.manifest.id}@${plugin.manifest.version}) não corresponde " +
                        "ao plano (${action.id}@${action.version}); a instalação foi cancelada",
                )
            }
        }

        val applied = mutableListOf<AppliedInstall>()
        val pendingIds = mutableSetOf<String>()
        for ((action, plugin) in orderStagedByDependencies(staged)) {
            val dir = applyStagedPlugin(paths, plugin)
            runCatching {
                SourcesStore.record(action.id, action.repo, action.channel, action.sha256, action.hold)
            }.onFailure { pluginLog.e("Failed to record plugin source for ${action.id}", it) }

            val deferred = isUpdate(action.id) || plugin.manifest.dependencies.any { (depId, dep) ->
                !dep.optional && (depId in pendingIds || isPendingReload(depId))
            }
            if (deferred) {
                pendingIds += action.id
                pluginLog.i("Applied ${action.id}@${action.version} from ${action.repo} (pending reload)")
            } else {
                pluginLog.i("Installed ${action.id}@${action.version} from ${action.repo}")
            }
            applied += AppliedInstall(action, dir, plugin.manifest, deferred)
        }
        return applied
    } finally {
        for ((_, plugin) in staged) discardStagedPlugin(paths, plugin)
    }
}

fun orderPluginIdsByDependencies(ids: List<String>, dependenciesOf: (String) -> Collection<String>): List<String> {
    val remaining = LinkedHashMap<String, Collection<String>>()
    for (id in ids) remaining[id] = dependenciesOf(id)

    val ordered = mutableListOf<String>()
    while (remaining.isNotEmpty()) {
        val ready = remaining.filter { (id, deps) -> deps.none { it != id && it in remaining } }
        if (ready.isEmpty()) {
            ordered += remaining.keys
            break
        }
        for (id in ready.keys) {
            ordered += id
            remaining.remove(id)
        }
    }
    return ordered
}

private fun orderStagedByDependencies(
    staged: List<Pair<RepoInstallAction, StagedPlugin>>,
): List<Pair<RepoInstallAction, StagedPlugin>> {
    val byId = staged.associateBy { it.first.id }
    return orderPluginIdsByDependencies(staged.map { it.first.id }) { id ->
        byId.getValue(id).second.manifest.dependencies.keys
    }.map { byId.getValue(it) }
}
