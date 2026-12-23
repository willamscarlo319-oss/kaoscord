package app.kaoscord.xposed.tweaks.plugins.internal

import app.kaoscord.plugins.BundleManifest
import app.kaoscord.plugins.pluginLog
import app.kaoscord.xposed.tweaks.plugins.PluginFactory

internal fun bundledPlugins(bundleManifest: BundleManifest): List<PluginFactory> =
    bundleManifest.pluginManifests().mapNotNull { (entry, manifest) ->
        runCatching {
            val flags = entry.internalFlags()
            val defaultSource = entry.defaultSource

            if (defaultSource != null) {
                stubPlugin(
                    manifest,
                    defaultSource,
                    flags,
                ) {}
            } else {
                internalPlugin(manifest, flags) {}
            }
        }
            .onFailure { pluginLog.e("Skipping bundled plugin '${entry.id}'", it) }
            .getOrNull()
    }

private fun BundleManifest.Plugin.internalFlags() = buildSet {
    add(InternalPluginFlags.INTERNAL)
    if (essential) add(InternalPluginFlags.ESSENTIAL)
    if (enabledByDefault) add(InternalPluginFlags.ENABLED_BY_DEFAULT)
}
