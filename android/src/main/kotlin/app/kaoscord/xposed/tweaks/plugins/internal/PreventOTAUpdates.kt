package app.kaoscord.xposed.tweaks.plugins.internal

import android.app.AlertDialog
import app.kaoscord.plugins.API_VERSION
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.xposed.hook
import app.kaoscord.xposed.tweaks.DiscordBundleUpdater

private val manifest = PluginManifest(
    id = "kaoscord.discord.prevent-ota-updates",
    name = "Bloquear atualizações OTA",
    description = "Impede que o Discord baixe e execute atualizações OTA.",
    author = "KaosCord",
    icon = "DenyIcon",
    version = API_VERSION,
)

internal val preventOtaUpdatesPlugin =
    internalPlugin(manifest) {
        start {
            if (startedLate) {
                withAppActivity {
                    it.runOnUiThread {
                        AlertDialog.Builder(it)
                            .setTitle("Talvez você não precise deste plugin")
                            .setMessage(
                                """
                                As atualizações OTA não quebram a maioria dos plugins e trazem correções e novidades.
                                Só use isto se você tiver um plugin que não funciona com atualizações OTA.
                                
                                Isto não apaga as atualizações OTA já baixadas, só impede que sejam executadas.
                                """.trimIndent(),
                            )
                            .setPositiveButton("Ativar mesmo assim") { d, _ ->
                                d.dismiss()
                                requireReload()
                            }
                            .setNegativeButton("Cancelar") { d, _ ->
                                d.dismiss()
                                disable()
                            }
                            .setOnCancelListener { d ->
                                d.dismiss()
                                disable()
                            }
                            .show()
                    }
                }

                return@start
            }

            val updater = DiscordBundleUpdater(classLoader)

            updater.checkForUpdate?.hook {
                before {
                    log.i("OTA update check prevented")
                    result = null
                }
            }
                ?: errors.tryEmit(
                    ClassNotFoundException(
                        "Não foi possível encontrar a verificação de atualizações OTA do Discord, " +
                            "então as atualizações ainda serão baixadas",
                    ),
                )

            updater.getBundle?.hook {
                after {
                    if (result != null) log.i("Prevented OTA update from running")
                    result = null
                }
            }
                ?: errors.tryEmit(
                    NoSuchFieldException(
                        "Não foi possível encontrar o carregamento do pacote OTA do Discord, " +
                            "então as atualizações OTA ainda serão executadas",
                    ),
                )
        }

        stop {
            requireReload()
        }
    }
