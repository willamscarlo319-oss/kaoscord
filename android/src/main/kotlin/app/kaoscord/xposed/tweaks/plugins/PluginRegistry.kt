package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.plugins.*
import app.kaoscord.plugins.external.DiscoveryFailure
import app.kaoscord.plugins.repos.PluginSource
import app.kaoscord.xposed.tweaks.plugins.external.forgetNativePluginLoader
import app.kaoscord.xposed.tweaks.plugins.external.nativePluginLoaders
import app.kaoscord.xposed.tweaks.plugins.internal.InternalPluginFlags

internal class PluginFactory(
    val manifest: PluginManifest,
    val internalFlags: Set<InternalPluginFlags> = emptySet(),
    val scriptPath: String? = null,
    val defaultSource: PluginSource? = null,
    private val load: (chain: Set<String>) -> PluginBuilder,
) {
    var chainedDependencies: Set<String>? = null
        private set

    private var chainedLoaders: Map<String, ClassLoader?>? = null

    private var builder: PluginBuilder? = null

    private fun loadersOf(chain: Set<String>) = chain.associateWith { nativePluginLoaders[it] }

    fun wouldRelink(chain: Set<String>) = builder == null || chainedLoaders != loadersOf(chain)

    fun build(chain: Set<String>): Plugin {
        val current = builder?.takeUnless { wouldRelink(chain) }
            ?: load(chain).also {
                builder = it
                chainedDependencies = chain
                chainedLoaders = loadersOf(chain)
            }

        return current.build(manifest)
    }
}

internal class PluginRegistry {
    val factories = mutableMapOf<String, PluginFactory>()

    val discoveryFailures = mutableMapOf<String, DiscoveryFailure>()

    val bootErrors: MutableMap<String, PluginError> = java.util.concurrent.ConcurrentHashMap()

    val loaded: MutableMap<String, LoadedPlugin> = java.util.concurrent.ConcurrentHashMap()

    val pendingUpdates = mutableMapOf<String, Version>()

    fun knownManifests(): Map<String, PluginManifest> = buildMap {
        for ((id, failure) in discoveryFailures) failure.manifest?.let { put(id, it) }
        for (factory in factories.values) put(factory.manifest.id, factory.manifest)
    }

    fun installedManifests(): Map<String, PluginManifest> = factories.values.associate { it.manifest.id to it.manifest }

    private var graphsStale = true
    private var cachedDependencies: PluginDependencyGraph? = null
    private var cachedKnownDependencies: PluginDependencyGraph? = null

    val dependencies: PluginDependencyGraph
        get() = rebuildGraphsIfStale().let { cachedDependencies!! }

    val knownDependencies: PluginDependencyGraph
        get() = rebuildGraphsIfStale().let { cachedKnownDependencies!! }

    private fun rebuildGraphsIfStale() {
        if (!graphsStale && cachedDependencies != null) return
        cachedDependencies = PluginDependencyGraph(installedManifests())
        cachedKnownDependencies = PluginDependencyGraph(knownManifests())
        graphsStale = false
    }

    fun installedVersions(): Map<String, Version> = factories.values.associate { it.manifest.id to it.manifest.version }

    fun installedDependencies(): Map<String, Map<String, VersionRange>> =
        factories.values.associate { it.manifest.id to it.manifest.dependencies.mapValues { ent -> ent.value.version } }

    fun add(factory: PluginFactory) {
        val id = factory.manifest.id
        factories[id] = factory
        discoveryFailures.remove(id)
        bootErrors.remove(id)
        graphsStale = true
    }

    fun forget(id: String) {
        factories.remove(id)
        discoveryFailures.remove(id)
        pendingUpdates.remove(id)
        bootErrors.remove(id)
        forgetNativePluginLoader(id)
        graphsStale = true
    }

    fun recordDiscoveryFailures(failures: Map<String, DiscoveryFailure>) {
        discoveryFailures.putAll(failures)
        graphsStale = true
    }
}
