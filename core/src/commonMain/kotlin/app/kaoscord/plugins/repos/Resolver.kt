package app.kaoscord.plugins.repos

import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.Version
import app.kaoscord.plugins.VersionRange
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

data class InstallPlan(val actions: List<PlannedAction>, val warnings: List<ResolveIssue>)

enum class UnresolvedReason(val js: String) {
    UNAVAILABLE("unavailable"),

    HELD("held"),

    TARGET("target"),
}

sealed class ResolveIssue {
    abstract val message: String

    protected abstract fun fields(): JsonObject

    fun toJson(): JsonObject = JsonObject(fields() + ("message" to JsonPrimitive(message)))

    data class UpToDate(val id: String, val version: Version) : ResolveIssue() {
        override val message get() = "'$id' já está na versão $version"
        override fun fields() = buildJsonObject {
            put("type", "upToDate")
            put("id", id)
            put("version", version.toString())
        }
    }

    data class Downgrade(val id: String, val from: Version, val to: Version) : ResolveIssue() {
        override val message get() = "Voltando '$id' da versão $from para a $to"
        override fun fields() = buildJsonObject {
            put("type", "downgrade")
            put("id", id)
            put("from", from.toString())
            put("to", to.toString())
        }
    }

    data class Breaks(
        val id: String,
        val version: Version,
        val dependent: String,
        val range: VersionRange,
        val fixedBy: String? = null,
    ) : ResolveIssue() {
        override val message get() = "Instalar $id@$version não atende a '$dependent' (requer $range)"
        override fun fields() = buildJsonObject {
            put("type", "breaks")
            put("id", id)
            put("version", version.toString())
            put("dependent", dependent)
            put("range", range.toString())
            put("fixedBy", fixedBy)
        }
    }

    data class Conflict(
        val id: String,
        val version: Version,
        val dependent: String,
        val dependentVersion: Version,
        val range: VersionRange,
    ) : ResolveIssue() {
        override val message
            get() = "A versão planejada $id@$version não atende a $dependent@$dependentVersion (requer $range)"
        override fun fields() = buildJsonObject {
            put("type", "conflict")
            put("id", id)
            put("version", version.toString())
            put("dependent", dependent)
            put("dependentVersion", dependentVersion.toString())
            put("range", range.toString())
        }
    }

    data class Unresolved(
        val id: String,
        val dependent: String,
        val dependentVersion: Version,
        val range: VersionRange,
        val optional: Boolean,
        val reason: UnresolvedReason,
        val installed: Version? = null,
        val detail: String? = null,
    ) : ResolveIssue() {
        override val message
            get() = when {
                reason == UnresolvedReason.TARGET && optional ->
                    "$detail; dependência opcional de $dependent@$dependentVersion ignorada"

                reason == UnresolvedReason.TARGET -> "$detail, necessária para $dependent@$dependentVersion"

                reason == UnresolvedReason.HELD && optional ->
                    "A dependência opcional '$id' de $dependent@$dependentVersion está com as atualizações " +
                        "pausadas na versão $installed (requer $range); ignorada"

                reason == UnresolvedReason.HELD ->
                    "A dependência '$id' está com as atualizações pausadas na versão $installed, " +
                        "que não atende a $dependent@$dependentVersion (requer $range); " +
                        "retome as atualizações de '$id' para que ela possa ser atualizada"

                optional ->
                    "A dependência opcional '$id' de $dependent@$dependentVersion não está disponível " +
                        "(requer $range); ignorada"

                installed != null ->
                    "A dependência '$id' de $dependent@$dependentVersion está instalada na versão $installed, " +
                        "mas nenhuma versão disponível atende a $range"

                else ->
                    "A dependência obrigatória '$id' de $dependent@$dependentVersion não está instalada " +
                        "nem disponível em nenhum repositório (requer $range)"
            }

        override fun fields() = buildJsonObject {
            put("type", "unresolved")
            put("id", id)
            put("dependent", dependent)
            put("dependentVersion", dependentVersion.toString())
            put("range", range.toString())
            put("optional", optional)
            put("reason", reason.js)
            put("installed", installed?.toString())
            put("detail", detail)
        }
    }

    data class Held(val id: String, val version: Version) : ResolveIssue() {
        override val message get() = "As atualizações de '$id' estão pausadas na versão $version"
        override fun fields() = buildJsonObject {
            put("type", "held")
            put("id", id)
            put("version", version.toString())
        }
    }

    data class Unavailable(val id: String, val version: String? = null) : ResolveIssue() {
        override val message
            get() = if (version != null) {
                "A versão $version de '$id' não está disponível"
            } else {
                "O plugin '$id' não está disponível em nenhum repositório"
            }

        override fun fields() = buildJsonObject {
            put("type", "unavailable")
            put("id", id)
            put("version", version)
        }
    }
}

data class PlannedAction(
    val id: String,
    val version: Version,
    val url: String,
    val sha256: String,
    val size: Long,
    val repo: String,
    val channel: String,
    val hold: Boolean?,
    val replaces: Version?,
    val dependents: Map<String, PlanDependent> = emptyMap(),
    val candidates: Map<String, Map<String, VersionCandidate>> = emptyMap(),
    val channelVersion: Version? = null,
)

data class VersionCandidate(val breaks: List<String>)

data class PlanDependent(val optional: Boolean, val range: VersionRange)

data class PlanTarget(
    val repo: String? = null,
    val version: String? = null,
    val channel: String? = null,
    val compatible: Boolean = false,
)

data class ResolveRequest(
    val id: String,
    val targets: Map<String, PlanTarget> = emptyMap(),
    val skipMissingOptionals: Boolean = false,
)

class PluginSystemResolveException(val issue: ResolveIssue) :
    PluginSystemError(PluginErrorCodes.RESOLVE_FAILED, issue.message, details = issue.toJson())

fun resolveInstall(
    request: ResolveRequest,
    repos: List<Pair<String, RepoIndex>>,
    installed: Map<String, Version>,
    sources: Map<String, PluginSource>,
    installedDependencies: Map<String, Map<String, VersionRange>> = emptyMap(),
): InstallPlan {
    val warnings = mutableListOf<ResolveIssue>()
    val actions = LinkedHashMap<String, PlannedAction>()

    val plannedDependencies = HashMap<String, Map<String, VersionRange>>()

    val edges = HashMap<String, MutableMap<String, PlanDependent>>()

    fun link(depId: String, dependent: String, optional: Boolean, range: VersionRange) {
        edges.getOrPut(depId) { mutableMapOf() }[dependent] = PlanDependent(optional, range)
    }

    fun channelOf(id: String) = request.targets[id]?.channel ?: sources[id]?.channel ?: REPO_CHANNEL_LATEST

    fun holdOf(id: String) = request.targets[id]?.let { it.version != null }

    fun reposFor(id: String): List<Pair<String, RepoIndex>> {
        val pinned = request.targets[id]?.repo ?: if (id in installed) sources[id]?.repo else null
        return if (pinned != null) repos.filter { (url, _) -> url == pinned } else repos
    }

    fun candidatesFor(id: String): List<Triple<String, Version, RepoVersion>> =
        reposFor(id).flatMap { (repoUrl, index) ->
            index.plugins[id]?.versions.orEmpty().mapNotNull { (key, entry) ->
                runCatching { Version.parse(key) }.getOrNull()?.let { Triple(repoUrl, it, entry) }
            }
        }

    fun ranked(candidates: List<Triple<String, Version, RepoVersion>>): List<Triple<String, Version, RepoVersion>> =
        candidates.filter { it.second.label == null }.ifEmpty { candidates }
            .distinctBy { it.second }
            .sortedByDescending { it.second }

    fun tryPlanning(block: () -> Unit): ResolveIssue? {
        val actionsBefore = LinkedHashMap(actions)
        val dependenciesBefore = HashMap(plannedDependencies)
        val edgesBefore = edges.mapValues { (_, dependents) -> dependents.toMutableMap() }
        val warningsBefore = warnings.size

        return try {
            block()
            null
        } catch (e: PluginSystemResolveException) {
            actions.clear()
            actions.putAll(actionsBefore)
            plannedDependencies.clear()
            plannedDependencies.putAll(dependenciesBefore)
            edges.clear()
            edges.putAll(edgesBefore)
            warnings.subList(warningsBefore, warnings.size).clear()
            e.issue
        }
    }

    fun pointerOf(id: String, channel: String) = reposFor(id).firstNotNullOfOrNull { (repoUrl, index) ->
        val plugin = index.plugins[id] ?: return@firstNotNullOfOrNull null
        val target = plugin.channels[channel] ?: return@firstNotNullOfOrNull null
        val version = runCatching { Version.parse(target) }.getOrNull() ?: return@firstNotNullOfOrNull null
        plugin.versions[target]?.let { Triple(repoUrl, version, it) }
    }

    fun fallbacksOf(id: String, pointer: Triple<String, Version, RepoVersion>) =
        listOf(pointer) + ranked(candidatesFor(id).filter { it.second < pointer.second })

    fun markFallback(id: String, channel: String) {
        val pointer = pointerOf(id, channel)?.second ?: return
        val action = actions[id] ?: return
        if (action.version != pointer) actions[id] = action.copy(channelVersion = pointer)
    }

    fun unchanged(id: String, choice: Triple<String, Version, RepoVersion>): Boolean {
        val source = sources[id] ?: return false
        val hold = holdOf(id)
        return installed[id] == choice.second &&
            source.repo == choice.first &&
            source.channel == channelOf(id) &&
            (source.hash == null || source.hash == choice.third.sha256) &&
            (hold == null || source.held == hold)
    }

    fun chooseTargeted(
        id: String,
        target: PlanTarget,
        range: VersionRange,
    ): Pair<List<Triple<String, Version, RepoVersion>>, String?> {
        val choice = when {
            target.version != null -> {
                val exact = Version.parse(target.version)
                candidatesFor(id).firstOrNull { it.second == exact }
                    ?: return emptyList<Triple<String, Version, RepoVersion>>() to
                        "A versão ${target.version} de '$id' não está disponível"
            }

            target.channel != null -> {
                val pointer = pointerOf(id, target.channel)
                    ?: return emptyList<Triple<String, Version, RepoVersion>>() to
                        "O canal '${target.channel}' de '$id' não está disponível"
                if (target.compatible) {
                    return fallbacksOf(id, pointer).filter { range.satisfies(it.second) }.let {
                        it to if (it.isEmpty()) {
                            "Nenhuma versão de '$id' até a ${pointer.second} atende a $range"
                        } else {
                            null
                        }
                    }
                }
                pointer
            }

            else -> return ranked(candidatesFor(id).filter { range.satisfies(it.second) }).let {
                it to if (it.isEmpty()) "Nenhuma versão disponível de '$id' atende a $range" else null
            }
        }

        if (!range.satisfies(choice.second)) {
            return emptyList<Triple<String, Version, RepoVersion>>() to
                "'$id'@${choice.second} não atende a $range"
        }
        return listOf(choice) to null
    }

    fun plan(id: String, chosen: Triple<String, Version, RepoVersion>) {
        val (repoUrl, version, entry) = chosen
        actions[id] = PlannedAction(
            id = id,
            version = version,
            url = entry.url,
            sha256 = entry.sha256,
            size = entry.size,
            repo = repoUrl,
            channel = channelOf(id),
            hold = holdOf(id),
            replaces = installed[id],
        )
        plannedDependencies[id] = entry.dependencies.mapValues { (_, dep) ->
            dep.version?.let(VersionRange::parse) ?: VersionRange.ANY
        }

        for ((depId, dep) in entry.dependencies) {
            val range = plannedDependencies.getValue(id).getValue(depId)
            val target = request.targets[depId]

            if (depId in actions) {
                link(depId, id, dep.optional, range)
                continue
            }

            val effective = installed[depId]
            if (target == null && effective != null && range.satisfies(effective)) continue
            if (target == null && effective == null && dep.optional && request.skipMissingOptionals) continue

            val held = target == null && sources[depId]?.held == true
            val (choices, problem) = when {
                held -> emptyList<Triple<String, Version, RepoVersion>>() to null
                target != null -> chooseTargeted(depId, target, range)
                else -> ranked(candidatesFor(depId).filter { range.satisfies(it.second) }) to null
            }

            var cause: ResolveIssue? = null
            val resolved = choices.any { choice ->
                if (effective != null && unchanged(depId, choice)) return@any true
                val failure = tryPlanning { plan(depId, choice) }
                if (failure == null) {
                    link(depId, id, dep.optional, range)
                    if (target?.channel != null && target.compatible) markFallback(depId, target.channel)
                } else if (cause == null) {
                    cause = failure
                }
                failure == null
            }
            if (resolved) continue

            cause?.let {
                if (!dep.optional) throw PluginSystemResolveException(it)
                warnings += it
            }

            val issue = ResolveIssue.Unresolved(
                id = depId,
                dependent = id,
                dependentVersion = version,
                range = range,
                optional = dep.optional,
                reason = when {
                    problem != null -> UnresolvedReason.TARGET
                    held -> UnresolvedReason.HELD
                    else -> UnresolvedReason.UNAVAILABLE
                },
                installed = effective,
                detail = problem,
            )

            if (dep.optional) {
                warnings += issue
            } else {
                throw PluginSystemResolveException(issue)
            }
        }
    }

    val rootTarget = request.targets[request.id]

    val rootChoices = if (rootTarget?.version != null) {
        val exact = Version.parse(rootTarget.version)
        listOf(
            candidatesFor(request.id).firstOrNull { it.second == exact }
                ?: throw PluginSystemResolveException(ResolveIssue.Unavailable(request.id, rootTarget.version)),
        )
    } else {
        val pointer = pointerOf(request.id, channelOf(request.id))
        when {
            pointer == null -> ranked(candidatesFor(request.id))
                .ifEmpty { throw PluginSystemResolveException(ResolveIssue.Unavailable(request.id)) }

            rootTarget?.channel != null && !rootTarget.compatible -> listOf(pointer)

            else -> fallbacksOf(request.id, pointer)
        }
    }

    var rootCause: ResolveIssue? = null
    val rootPlanned = rootChoices.any { choice ->
        installed[request.id]?.let { current ->
            if (unchanged(request.id, choice)) {
                return InstallPlan(emptyList(), listOf(ResolveIssue.UpToDate(request.id, current)))
            }
        }

        val failure = tryPlanning { plan(request.id, choice) }
        if (failure != null && rootCause == null) rootCause = failure
        failure == null
    }
    if (!rootPlanned) throw PluginSystemResolveException(rootCause!!)
    if (rootTarget?.version == null) markFallback(request.id, channelOf(request.id))

    installed[request.id]?.let { current ->
        val chosen = actions.getValue(request.id).version
        if (chosen < current) warnings.add(0, ResolveIssue.Downgrade(request.id, current, chosen))
    }

    for (action in actions.values) {
        for ((dependent, deps) in installedDependencies) {
            if (dependent in actions) continue
            val range = deps[action.id] ?: continue
            if (!range.satisfies(action.version)) {
                warnings += ResolveIssue.Breaks(action.id, action.version, dependent, range)
            }
        }

        for ((dependent, deps) in plannedDependencies) {
            val range = deps[action.id] ?: continue
            if (!range.satisfies(action.version)) {
                warnings += ResolveIssue.Conflict(
                    action.id,
                    action.version,
                    dependent,
                    actions.getValue(dependent).version,
                    range,
                )
            }
        }
    }

    fun breaks(id: String, version: Version) = installedDependencies
        .filter { (dependent, deps) -> dependent !in actions && deps[id]?.satisfies(version) == false }
        .keys.toList()

    return InstallPlan(
        actions.values.map { action ->
            val dependents = edges[action.id].orEmpty()
            val candidates = repos.mapNotNull { (repoUrl, index) ->
                val plugin = index.plugins[action.id] ?: return@mapNotNull null
                repoUrl to plugin.versions.keys.mapNotNull { key ->
                    val version = runCatching { Version.parse(key) }.getOrNull() ?: return@mapNotNull null
                    if (dependents.values.all { it.range.satisfies(version) }) {
                        key to VersionCandidate(
                            breaks(
                                action.id,
                                version,
                            ),
                        )
                    } else {
                        null
                    }
                }.toMap()
            }.toMap()

            action.copy(dependents = dependents, candidates = candidates)
        },
        warnings,
    )
}
