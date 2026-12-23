package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginStatesStore
import app.kaoscord.plugins.external.MANIFEST_FILE
import app.kaoscord.plugins.pluginLog
import app.kaoscord.plugins.repos.SourcesStore
import app.kaoscord.plugins.toPluginError
import app.kaoscord.xposed.tweak
import app.kaoscord.xposed.tweaks.plugins.external.discoverExternalPlugins
import app.kaoscord.xposed.tweaks.plugins.internal.*
import java.io.File

val pluginLoader by tweak {
    val errors = mutableListOf<String>()

    PluginStatesStore.ensureLoaded(pluginPaths(appInfo.dataDir))

    val sources = SourcesStore.ensureLoaded(pluginPaths(appInfo.dataDir)).toMutableMap()
    for ((id, source) in defaultSourcesToSeed(allInternalPlugins, sources)) {
        runCatching { SourcesStore.set(id, source) }
            .onSuccess { sources[id] = source }
            .onFailure { pluginLog.e("Failed to record stub source for $id", it) }
    }

    val distRoot = externalPluginsRoot(appInfo.dataDir)
    val shadowed = shadowedInternalIds(allInternalPlugins, sources) { id ->
        File(File(distRoot, id), MANIFEST_FILE).isFile
    }
    for (id in shadowed) pluginLog.i("Using installed copy of internal plugin: $id")

    val known = allInternalPlugins.filterNot { it.manifest.id in shadowed }

    val discovery = discoverExternalPlugins(appInfo.dataDir, known.associate { it.manifest.id to it.manifest })
    val external = discovery.factories

    pluginRegistry.recordDiscoveryFailures(discovery.failures)

    for (factory in known + external) pluginRegistry.add(factory)

    PluginStatesStore.batchSave {
        val slot = PluginStatesStore.boot

        for (factory in known + external) {
            val manifest = factory.manifest

            try {
                val essential = InternalPluginFlags.ESSENTIAL in factory.internalFlags
                val enabledByDefault = InternalPluginFlags.ENABLED_BY_DEFAULT in factory.internalFlags

                val shouldLoad = slot.isPluginEnabled(manifest.id) ||
                    essential ||
                    (enabledByDefault && !slot.hasPlugin(manifest.id))

                if (!shouldLoad) {
                    pluginLog.i("Skipping disabled plugin: ${manifest.id}")
                    continue
                }
                loadPlugin(factory)
            } catch (e: Throwable) {
                val err = "Failed to load plugin ${manifest.id}: ${e.message}"
                errors += err
                pluginRegistry.bootErrors[manifest.id] = e.toPluginError(PluginErrorCodes.LOAD_FAILED)
                pluginLog.e(err, e)
            }
        }
    }

    pluginLog.i("Loaded ${pluginRegistry.loaded.size} plugins with ${errors.size} errors")
    for (err in errors) pluginLog.e(err)
}
