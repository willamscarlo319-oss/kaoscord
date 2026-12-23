package app.kaoscord.xposed.tweaks.plugins.external

import app.kaoscord.plugins.PluginDependencyGraph
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.external.ExternalManifest
import app.kaoscord.plugins.external.MANIFEST_FILE
import app.kaoscord.plugins.external.validate
import app.kaoscord.plugins.plugin
import app.kaoscord.plugins.pluginLog
import app.kaoscord.xposed.KaosCordJson
import app.kaoscord.xposed.requireInside
import app.kaoscord.xposed.tweaks.plugins.PluginFactory
import java.io.File

internal fun parseExternalPluginDir(dir: File): ParsedExternalPlugin = ParsedExternalPlugin(
    dir,
    KaosCordJson.decodeFromString(ExternalManifest.serializer(), File(dir, MANIFEST_FILE).readText())
        .also { it.validate() },
)

internal fun readExternalPluginDir(dir: File, knownManifests: Map<String, PluginManifest>): PluginFactory =
    readParsedPlugin(parseExternalPluginDir(dir), knownManifests)

internal fun readParsedPlugin(
    parsed: ParsedExternalPlugin,
    knownManifests: Map<String, PluginManifest>,
): PluginFactory {
    val manifest = parsed.manifest.toPluginManifest()
    val id = manifest.id

    val graph = PluginDependencyGraph(knownManifests + (id to manifest))

    for (depId in manifest.dependencies.keys) {
        val problem = graph.problem(id, depId) ?: continue

        if (manifest.dependencies.getValue(depId).optional) {
            pluginLog.w("Optional ${problem.reason} for plugin '$id'; ignoring")
        } else {
            throw PluginSystemError(problem.code, "Plugin '$id': ${problem.reason}")
        }
    }

    return buildExternalFactory(parsed)
}

internal fun buildExternalFactory(parsed: ParsedExternalPlugin): PluginFactory {
    val (dir, manifest) = parsed.dir to parsed.manifest

    val pluginManifest = manifest.toPluginManifest()

    val scriptPath = manifest.dist?.script?.let { script ->
        val file = File(dir, script)
        file.requireInside(dir, "dist.script", script)
        if (!file.isFile) {
            pluginLog.i("dist.script does not exist, skipping JS for ${pluginManifest.id}: $script")
            null
        } else {
            file.absolutePath
        }
    }

    val android = manifest.dist?.android

    pluginLog.i("Discovered external plugin: ${pluginManifest.id} ${pluginManifest.version}")

    return PluginFactory(pluginManifest, scriptPath = scriptPath) { chain ->
        if (android == null) {
            plugin {}
        } else {
            val dexCache = File(dir.parentFile, DEX_CACHE_DIR).apply { mkdirs() }
            loadNativeBuilder(dir, dexCache, android, manifest.id, chain.mapNotNull { nativePluginLoaders[it] })
        }
    }
}
