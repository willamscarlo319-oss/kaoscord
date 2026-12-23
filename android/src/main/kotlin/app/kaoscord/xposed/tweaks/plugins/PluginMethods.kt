package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.bridge.asDelegate
import app.kaoscord.core.KaosCordJson
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginFlags
import app.kaoscord.plugins.PluginStatesStore
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.external.requireValidPluginId
import app.kaoscord.plugins.pluginLog
import app.kaoscord.plugins.repos.SourcesStore
import app.kaoscord.plugins.toJSPayload
import app.kaoscord.xposed.tweak
import app.kaoscord.xposed.tweaks.plugins.internal.InternalPluginFlags
import app.kaoscord.xposed.tweaks.plugins.internal.internalPluginOf
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.encodeToJsonElement
import java.io.File

val pluginMethods by tweak {
    pluginSystemMethod("kaoscord.plugins.getConstants") {
        mapOf(
            "storageRootPath" to pluginStorageRoot(appInfo.dataDir).absolutePath,
            "distRootPath" to externalPluginsRoot(appInfo.dataDir).absolutePath,
            "defaultsOnlySlot" to PluginStatesStore.DEFAULTS_SLOT,
        )
    }

    pluginSystemMethod("kaoscord.plugins.list") {
        val sources = SourcesStore.ensureLoaded(pluginPaths(appInfo.dataDir))
        pluginRegistry.factories.values.map { factory ->
            factory.toJSPayload(
                pluginRegistry.loaded[factory.manifest.id],
                pluginRegistry.bootErrors[factory.manifest.id],
                sources[factory.manifest.id],
            )
        } + pluginRegistry.discoveryFailures.mapNotNull { (id, failure) ->
            val manifest = failure.manifest ?: return@mapNotNull null
            failure.toJSPayload(manifest, sources[id])
        }
    }

    pluginSystemAsyncMethod("kaoscord.plugins.stop") { args ->
        val argv = args.asDelegate()
        val pluginId by argv.string()

        stopNativePlugin(pluginId)
        null
    }

    pluginSystemAsyncMethod("kaoscord.plugins.restart") { args ->
        pluginOperations.withLock {
            val argv = args.asDelegate()
            val pluginId by argv.string()

            restartPlugin(pluginId)
            null
        }
    }

    pluginSystemAsyncMethod("kaoscord.plugins.uninstall") { args ->
        pluginOperations.withLock {
            val argv = args.asDelegate()
            val pluginId by argv.string()

            val factory = pluginRegistry.factories[pluginId]
            if (factory != null && InternalPluginFlags.INTERNAL in factory.internalFlags) {
                throw PluginSystemError(
                    PluginErrorCodes.NOT_ALLOWED,
                    "O plugin $pluginId é interno e não pode ser desinstalado",
                )
            }

            disablePlugin(pluginId)
            pluginRegistry.forget(pluginId)

            requireValidPluginId(pluginId)

            File(externalPluginsRoot(appInfo.dataDir), pluginId).deleteRecursively()
            for (dir in pluginStorageDirsOfAllSlots(appInfo.dataDir, pluginId)) dir.deleteRecursively()
            PluginStatesStore.removePluginFromAllSlots(pluginPaths(appInfo.dataDir), pluginId)
            runCatching { SourcesStore.remove(pluginId) }
                .onFailure { pluginLog.e("Failed to remove plugin source for $pluginId", it) }

            pluginLog.i("Uninstalled plugin: $pluginId")

            val restored = internalPluginOf(pluginId)?.let { stub ->
                pluginRegistry.add(stub)
                stub.defaultSource?.let { source ->
                    runCatching { SourcesStore.set(pluginId, source) }
                        .onFailure { pluginLog.e("Failed to record stub source for $pluginId", it) }
                }

                pluginLog.i("Restored internal plugin: $pluginId")
                stub.toJSPayload(source = SourcesStore[pluginId])
            }

            emitDependencyGraphUpdate()
            mapOf("restored" to restored)
        }
    }

    pluginSystemAsyncMethod("kaoscord.plugins.setEnabled") { args ->
        pluginOperations.withLock {
            val argv = args.asDelegate()
            val pluginId by argv.string()
            val enabled by argv.boolean()
            val requiredByUser by argv.booleanOrNull()

            val factory = pluginRegistry.factories[pluginId]
            val entry = pluginRegistry.loaded[pluginId]

            if (enabled) {
                val problems = factory?.dependencyProblemsToJSPayload(pluginRegistry.factories).orEmpty()
                if (problems.isNotEmpty()) {
                    throw PluginSystemError(
                        PluginErrorCodes.DEPENDENCIES_UNSATISFIED,
                        unsatisfiedDependenciesMessage(pluginId, problems),
                        details = buildJsonObject { put("problems", KaosCordJson.encodeToJsonElement(problems)) },
                    )
                }

                val requiredByUser = requiredByUser == true

                entry?.let { it.scope.flags.value += pluginEnablementFlags(requiredByUser) }
                enablePlugin(pluginId, requiredByUser)
            } else {
                disablePlugin(pluginId)
            }
            null
        }
    }

    pluginSystemAsyncMethod("kaoscord.plugins.setHeld") { args ->
        val pluginId = args.getOrNull(0) as? String
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Era esperado um ID de plugin")
        val held = args.getOrNull(1) as? Boolean
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Era esperado um booleano")

        SourcesStore.ensureLoaded(pluginPaths(appInfo.dataDir))

        val factory = pluginRegistry.factories[pluginId]
            ?: throw PluginSystemError(PluginErrorCodes.NOT_FOUND, "Plugin desconhecido: '$pluginId'")
        if (InternalPluginFlags.INTERNAL in factory.internalFlags && SourcesStore[pluginId] == null) {
            throw PluginSystemError(
                PluginErrorCodes.NOT_ALLOWED,
                "O plugin $pluginId é interno e é atualizado junto com o KaosCord",
            )
        }

        SourcesStore.setHeld(pluginId, held).toJSPayload()
    }
}
