package app.kaoscord.xposed.tweaks.plugins.internal

import app.kaoscord.plugins.PluginBuilder
import app.kaoscord.plugins.PluginDependency
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.RESERVED_DEPENDENCY_IDS
import app.kaoscord.plugins.plugin
import app.kaoscord.plugins.repos.PluginSource
import app.kaoscord.xposed.tweaks.bundleManifest
import app.kaoscord.xposed.tweaks.plugins.PluginFactory

enum class InternalPluginFlags {
    INTERNAL,
    ESSENTIAL,
    ENABLED_BY_DEFAULT,
    API,
}

internal fun internalPlugin(
    manifest: PluginManifest,
    flags: Set<InternalPluginFlags> = setOf(InternalPluginFlags.INTERNAL),
    block: PluginBuilder.() -> Unit,
): PluginFactory {
    val builder = plugin(block)
    return PluginFactory(manifest.withReservedDependencies(), flags) { builder }
}

private fun internalPlugin(
    manifest: PluginManifest,
    flags: Set<InternalPluginFlags> = setOf(InternalPluginFlags.INTERNAL),
    defaultSource: PluginSource?,
    block: PluginBuilder.() -> Unit,
): PluginFactory {
    val builder = plugin(block)
    return PluginFactory(manifest.withReservedDependencies(), flags, defaultSource = defaultSource) { builder }
}

internal fun stubPlugin(
    manifest: PluginManifest,
    source: PluginSource,
    flags: Set<InternalPluginFlags> = setOf(InternalPluginFlags.INTERNAL),
    block: PluginBuilder.() -> Unit = {},
): PluginFactory {
    require(source.repo != null) { "Stub plugin ${manifest.id} needs a source repository" }
    require(manifest.id !in RESERVED_DEPENDENCY_IDS) { "Reserved plugin ${manifest.id} can't be a stub" }
    return internalPlugin(manifest, flags, source, block)
}

private fun PluginManifest.withReservedDependencies(): PluginManifest {
    if (id in RESERVED_DEPENDENCY_IDS) return this
    val missing = RESERVED_DEPENDENCY_IDS - dependencies.keys
    if (missing.isEmpty()) return this
    return copy(dependencies = dependencies + missing.associateWith { PluginDependency() })
}

internal val internalPlugins: List<PluginFactory> by lazy {
    listOf(apiProviderPlugin, discordProviderPlugin, recoveryPlugin, noTrackPlugin, preventOtaUpdatesPlugin)
}

internal val allInternalPlugins: List<PluginFactory> by lazy {
    internalPlugins + bundledPlugins(bundleManifest)
        .filterNot { b -> internalPlugins.any { it.manifest.id == b.manifest.id } }
}

internal fun internalPluginOf(id: String): PluginFactory? = allInternalPlugins.find { it.manifest.id == id }

internal fun defaultSourcesToSeed(
    internals: Collection<PluginFactory>,
    existing: Map<String, PluginSource>,
): Map<String, PluginSource> = buildMap {
    for (factory in internals) {
        val source = factory.defaultSource ?: continue
        if (factory.manifest.id !in existing) put(factory.manifest.id, source)
    }
}

internal fun shadowedInternalIds(
    internals: Collection<PluginFactory>,
    sources: Map<String, PluginSource>,
    isInstalled: (String) -> Boolean,
): Set<String> = internals.mapNotNullTo(mutableSetOf()) { factory ->
    factory.manifest.id.takeIf { it in sources && isInstalled(it) }
}
