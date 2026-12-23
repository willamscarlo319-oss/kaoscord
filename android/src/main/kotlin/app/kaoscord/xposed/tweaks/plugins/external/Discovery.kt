package app.kaoscord.xposed.tweaks.plugins.external

import app.kaoscord.plugins.PluginDependencyGraph
import app.kaoscord.plugins.PluginError
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.external.DiscoveryFailure
import app.kaoscord.plugins.external.ExternalManifest
import app.kaoscord.plugins.external.MANIFEST_FILE
import app.kaoscord.plugins.external.ParsedPlugin
import app.kaoscord.plugins.external.sessionSkip
import app.kaoscord.plugins.pluginLog
import app.kaoscord.xposed.tweaks.plugins.*
import java.io.File

internal class ParsedExternalPlugin(val dir: File, manifest: ExternalManifest) : ParsedPlugin(manifest)

internal class ExternalDiscovery(val factories: List<PluginFactory>, val failures: Map<String, DiscoveryFailure>)

internal fun discoverExternalPlugins(
    dataDir: String,
    internalManifests: Map<String, PluginManifest>,
): ExternalDiscovery {
    val failures = mutableMapOf<String, DiscoveryFailure>()
    val root = externalPluginsRoot(dataDir)
    if (!root.isDirectory) return ExternalDiscovery(emptyList(), failures)

    root.listFiles { it.name.startsWith(".") && it.name != DEX_CACHE_DIR }
        ?.forEach { it.deleteRecursively() }

    val dirs = root.listFiles { it.isDirectory && !it.name.startsWith(".") }
        ?: return ExternalDiscovery(emptyList(), failures)

    val parsed = mutableMapOf<String, ParsedExternalPlugin>()
    for (dir in dirs) {
        if (!File(dir, MANIFEST_FILE).isFile) continue

        try {
            val plugin = parseExternalPluginDir(dir)
            if (plugin.manifest.id in internalManifests) {
                pluginLog.w("Ignoring installed copy of internal plugin '${plugin.manifest.id}' in '${dir.name}'")
                continue
            }
            parsed[plugin.manifest.id] = plugin
        } catch (e: Throwable) {
            failures[dir.name] = DiscoveryFailure(
                null,
                listOf(
                    PluginError(
                        PluginErrorCodes.MANIFEST_INVALID,
                        "Não foi possível ler o manifesto do plugin: ${e.message}",
                    ),
                ),
            )
            pluginLog.e("Failed to read external plugin in '${dir.name}'", e)
        }
    }

    val graph = PluginDependencyGraph(
        internalManifests + parsed.mapValues { (_, plugin) -> plugin.manifest.toPluginManifest() },
    )
    val order = graph.loadOrder()

    for ((id, problems) in order.dropped) {
        val plugin = parsed[id] ?: continue
        failures.sessionSkip(
            id,
            plugin.manifest.toPluginManifest(),
            problems.map { PluginError(it.code, "Dependência não atendida: ${it.reason}") },
        )
    }

    for (id in order.cycles) {
        val plugin = parsed[id] ?: continue
        failures.sessionSkip(
            id,
            plugin.manifest.toPluginManifest(),
            listOf(PluginError(PluginErrorCodes.DEPENDENCY_CYCLE, "Ciclo de dependências")),
        )
    }

    val failed = mutableSetOf<String>()
    val result = mutableListOf<PluginFactory>()
    for (id in order.ordered) {
        val plugin = parsed[id] ?: continue

        val failedRequired = graph.requiredDependencies(id).intersect(failed)
        if (failedRequired.isNotEmpty()) {
            failed += id
            failures.sessionSkip(
                id,
                plugin.manifest.toPluginManifest(),
                failedRequired.map {
                    PluginError(PluginErrorCodes.DEPENDENCY_FAILED, "Não foi possível carregar a dependência '$it'")
                },
            )
            continue
        }

        try {
            result += buildExternalFactory(plugin)
        } catch (e: Throwable) {
            failed += id
            failures[id] = DiscoveryFailure(
                plugin.manifest.toPluginManifest(),
                listOf(PluginError(PluginErrorCodes.LOAD_FAILED, "Falha ao carregar: ${e.message}")),
            )
            pluginLog.e("Failed to load external plugin '$id'", e)
        }
    }

    return ExternalDiscovery(result, failures)
}
