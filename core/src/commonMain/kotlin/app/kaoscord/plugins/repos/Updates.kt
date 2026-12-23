package app.kaoscord.plugins.repos

import app.kaoscord.plugins.Version
import app.kaoscord.plugins.VersionRange

data class PluginUpdate(
    val id: String,
    val installed: Version,
    val available: Version,
    val channel: String,
    val repo: String,
    val size: Long,
    val includes: List<PlannedAction>,
    val warnings: List<ResolveIssue>,
    val blocker: ResolveIssue?,
    val channelVersion: Version? = null,
)

fun findUpdates(
    repos: List<Pair<String, RepoIndex>>,
    installed: Map<String, Version>,
    pending: Map<String, Version>,
    sources: Map<String, PluginSource>,
    installedDependencies: Map<String, Map<String, VersionRange>>,
): List<PluginUpdate> {
    val indexes = repos.toMap()
    val entries = HashMap<String, RepoVersion>()

    val updates = buildList {
        for ((id, source) in sources) {
            val repo = source.repo ?: continue
            if (repo == INTERNAL_REPO_URL) continue

            val installedVersion = installed[id] ?: continue
            val plugin = indexes[repo]?.plugins?.get(id) ?: continue
            val target = plugin.channels[source.channel] ?: continue
            val available = runCatching { Version.parse(target) }.getOrNull() ?: continue
            val entry = plugin.versions[target] ?: continue

            val current = pending[id] ?: installedVersion
            val republished = available.compareTo(current) == 0 &&
                source.hash != null && entry.sha256 != source.hash
            if (!(available > current || republished)) continue

            val (plan, blocker) = if (source.held) {
                null to ResolveIssue.Held(id, current)
            } else {
                try {
                    resolveInstall(
                        ResolveRequest(id, skipMissingOptionals = true),
                        repos,
                        installed,
                        sources,
                        installedDependencies,
                    ) to null
                } catch (e: PluginSystemResolveException) {
                    null to e.issue
                }
            }

            var version = available
            var versionEntry = entry
            var channelVersion: Version? = null
            if (plan != null) {
                val planned = plan.actions.firstOrNull { it.id == id }?.version ?: continue
                if (planned != available) {
                    if (planned <= current) continue
                    version = planned
                    channelVersion = available
                    versionEntry = plugin.versions.entries
                        .first { (key, _) -> runCatching { Version.parse(key) }.getOrNull() == planned }.value
                }
            }

            entries[id] = versionEntry
            add(
                PluginUpdate(
                    id = id,
                    installed = current,
                    available = version,
                    channel = source.channel,
                    repo = repo,
                    size = versionEntry.size,
                    includes = plan?.actions.orEmpty().filter { it.id != id },
                    warnings = plan?.warnings.orEmpty(),
                    blocker = blocker,
                    channelVersion = channelVersion,
                ),
            )
        }
    }

    val unblocked = updates.filter { it.blocker == null }.associateBy { it.id }

    fun acceptedByUpdate(dependent: String, id: String, version: Version): Boolean {
        if (dependent !in unblocked) return false
        val dep = entries.getValue(dependent).dependencies[id] ?: return true
        return (dep.version?.let(VersionRange::parse) ?: VersionRange.ANY).satisfies(version)
    }

    return updates.map { update ->
        update.copy(
            warnings = update.warnings.map { issue ->
                if (issue is ResolveIssue.Breaks && acceptedByUpdate(issue.dependent, issue.id, issue.version)) {
                    issue.copy(fixedBy = issue.dependent)
                } else {
                    issue
                }
            },
        )
    }
}
