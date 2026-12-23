package app.kaoscord.plugins

class DependencyProblem(val code: String, val reason: String)

class LoadOrder(
    val ordered: List<String>,
    val dropped: Map<String, List<DependencyProblem>>,
    val cycles: Set<String>,
    val satisfied: Map<String, Set<String>>,
)

class PluginDependencyGraph(private val manifests: Map<String, PluginManifest>) {

    fun has(id: String): Boolean = id in manifests

    fun problem(dependentId: String, depId: String): DependencyProblem? {
        val dep = manifests[dependentId]?.dependencies?.get(depId) ?: return null
        return problemOf(depId, dep, manifests[depId]?.version)
    }

    fun satisfiedDependencies(id: String): Set<String> =
        dependenciesOf(id).filterKeys { depId -> problem(id, depId) == null }.keys

    fun unsatisfiedOptionalDependencies(id: String): Set<String> = dependenciesOf(id)
        .filterValues { it.optional }
        .filterKeys { depId -> has(depId) && problem(id, depId) != null }
        .keys

    fun requiredDependencies(id: String): Set<String> = dependenciesOf(id).filterValues { !it.optional }.keys

    fun requiredDependents(id: String): Set<String> {
        val found = mutableSetOf(id)

        var changed = true
        while (changed) {
            changed = false
            for ((dependentId, manifest) in manifests) {
                if (dependentId in found) continue
                val requiresDropped = manifest.dependencies.any { (depId, dep) ->
                    !dep.optional && depId in found
                }
                if (requiresDropped) {
                    found += dependentId
                    changed = true
                }
            }
        }

        return found - id
    }

    fun satisfiedOptionalDependents(id: String): Set<String> = buildSet {
        for ((dependentId, manifest) in manifests) {
            val dep = manifest.dependencies[id] ?: continue
            if (!dep.optional) continue
            if (problem(dependentId, id) == null) add(dependentId)
        }
    }

    fun loadOrder(): LoadOrder {
        val dropped = mutableMapOf<String, List<DependencyProblem>>()
        val satisfied = mutableMapOf<String, Set<String>>()

        var changed = true
        while (changed) {
            changed = false

            for ((id, manifest) in manifests) {
                if (id in dropped) continue

                val problems = mutableListOf<DependencyProblem>()
                val linkable = mutableSetOf<String>()

                for ((depId, dep) in manifest.dependencies) {
                    val version = if (depId in dropped) null else manifests[depId]?.version
                    val problem = problemOf(depId, dep, version)

                    when {
                        problem == null -> linkable += depId
                        !dep.optional -> problems += problem
                    }
                }

                if (problems.isEmpty()) {
                    satisfied[id] = linkable
                } else {
                    dropped[id] = problems
                    satisfied -= id
                    changed = true
                }
            }
        }

        val remaining = manifests.keys.filterTo(mutableSetOf()) { it !in dropped }
        val ordered = mutableListOf<String>()
        val cycles = mutableSetOf<String>()

        while (remaining.isNotEmpty()) {
            val ready = remaining.filter { id ->
                dependenciesOf(id).none { (depId, dep) ->
                    depId in remaining && depId != id &&
                        (!dep.optional || depId in satisfied[id].orEmpty())
                }
            }

            if (ready.isEmpty()) {
                cycles += remaining
                break
            }

            ordered += ready
            remaining -= ready.toSet()
        }

        return LoadOrder(ordered, dropped, cycles, satisfied)
    }

    private fun dependenciesOf(id: String): Map<String, PluginDependency> = manifests[id]?.dependencies.orEmpty()

    private fun problemOf(depId: String, dep: PluginDependency, version: Version?): DependencyProblem? = when {
        version == null -> DependencyProblem(
            PluginErrorCodes.DEPENDENCY_MISSING,
            "dependência '$depId' ausente",
        )

        !dep.version.satisfies(version) -> DependencyProblem(
            PluginErrorCodes.DEPENDENCY_UNSATISFIED,
            "a versão $version da dependência '$depId' não atende a '${dep.version}'",
        )

        else -> null
    }
}
