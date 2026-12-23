package app.kaoscord.xposed.tweaks.plugins.internal

import app.kaoscord.plugins.API_VERSION
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.xposed.api.registerNativeMethod

private val manifest = PluginManifest(
    id = "kaoscord.example",
    name = "Plugin de exemplo",
    description = "Plugin de exemplo.",
    author = "KaosCord",
    version = API_VERSION,
)

internal val examplePlugin =
    internalPlugin(manifest, setOf(InternalPluginFlags.INTERNAL, InternalPluginFlags.ESSENTIAL)) {
        start {
            log.i("started in ${appInfo.packageName}")
            registerNativeMethod("kaoscord.example.test") { args ->
                log.i("kaoscord.example.test($args)")
                null
            }

            registerNativeMethod("kaoscord.example.test.error") {
                errors.tryEmit(Exception("Exceção de teste!"))
            }
        }
    }
