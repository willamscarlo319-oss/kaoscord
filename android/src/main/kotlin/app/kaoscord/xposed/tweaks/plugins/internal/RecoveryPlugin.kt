package app.kaoscord.xposed.tweaks.plugins.internal

import android.app.Activity
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.MotionEvent
import android.widget.Toast
import app.kaoscord.plugins.API_VERSION
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.PluginScope
import app.kaoscord.plugins.PluginStatesStore
import app.kaoscord.reloadApp
import app.kaoscord.xposed.*
import app.kaoscord.xposed.api.registerNativeMethod
import app.kaoscord.xposed.tweaks.DevLoader
import app.kaoscord.xposed.tweaks.base.withAppActivity
import app.kaoscord.xposed.tweaks.crashRecoveryTriggered
import app.kaoscord.xposed.tweaks.plugins.pluginPaths
import app.kaoscord.xposed.tweaks.resetCrashCount

private val manifest = PluginManifest(
    id = "kaoscord.recovery",
    name = "Recuperação",
    description = "Trata erros e oferece opções de solução de problemas para o KaosCord.",
    author = "KaosCord",
    icon = "ShieldIcon",
    version = API_VERSION,
)

internal val recoveryPlugin =
    internalPlugin(manifest, setOf(InternalPluginFlags.INTERNAL, InternalPluginFlags.ESSENTIAL)) {
        start {
            if (PluginStatesStore.activeSlotId == PluginStatesStore.DEFAULTS_SLOT) {
                PluginStatesStore.setActiveSlot(pluginPaths(appInfo.dataDir), PluginStatesStore.PRIMARY_SLOT, false)
            }

            addBridgeMethods()
            recoveryHook()
        }
    }

fun showRecoveryAlert(context: Context) {
    val options = listOf<Pair<String, () -> Unit>>(
        "Recarregar" to ::reloadApp,
        "Entrar no modo de recuperação" to {
            PluginStatesStore.setActiveSlot(
                pluginPaths(context.dataDir.absolutePath),
                PluginStatesStore.DEFAULTS_SLOT,
                oneShot = true,
            )
            reloadApp()
        },
    ) + DevLoader.recoveryOptions

    AlertDialog.Builder(context)
        .setTitle("Opções de recuperação do KaosCord")
        .setItems(options.map { it.first }.toTypedArray()) { _, which -> options[which].second() }
        .show()
}

fun PluginScope.addBridgeMethods() {
    withAppActivity { act ->
        registerNativeMethod("kaoscord.showRecoveryAlert") {
            showRecoveryAlert(act)
            null
        }

        registerNativeMethod("kaoscord.alertError") {
            val (error, version) = it
            val errorString = "$error"

            val clipboard = act.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clip = ClipData.newPlainText("Rastreamento de pilha", errorString)

            AlertDialog.Builder(act)
                .setTitle("Erro do KaosCord")
                .setMessage(
                    """
                        KaosCord: $version
                        Discord: ${act.versionName()} (${act.versionCode()})
                        Dispositivo: ${Build.MANUFACTURER} ${Build.MODEL}


                    """.trimIndent() + errorString,
                )
                .setPositiveButton(android.R.string.ok) { dialog, _ -> dialog.dismiss() }
                .setNeutralButton(android.R.string.copy) { dialog, _ ->
                    @Suppress("UsePropertyAccessSyntax")
                    clipboard.setPrimaryClip(clip)
                    Toast.makeText(act, "Rastreamento de pilha copiado", Toast.LENGTH_SHORT).show()
                    dialog.dismiss()
                }
                .setNegativeButton("Recuperação") { dialog, _ ->
                    showRecoveryAlert(act)
                    dialog.dismiss()
                }
                .show()

            null
        }
    }
}

fun recoveryHook() {
    var holdRunnable: Runnable? = null
    val handler = Handler(Looper.getMainLooper())

    withAppActivity {
        if (crashRecoveryTriggered) {
            AlertDialog.Builder(it)
                .setTitle("Iniciado no modo de recuperação")
                .setMessage("O KaosCord detectou falhas seguidas e foi iniciado no modo de recuperação.")
                .setPositiveButton(android.R.string.ok) { d, _ -> d.dismiss() }
                .setNeutralButton("Sair do modo de recuperação") { _, _ -> reloadApp() }
                .show()
        }

        val hook = Activity::class.java.method("dispatchTouchEvent", MotionEvent::class.java).hook {
            before {
                val event = param.args[0] as MotionEvent
                val activity = param.thisObject as Activity

                if (event.pointerCount == 2) {
                    when (event.actionMasked) {
                        MotionEvent.ACTION_POINTER_DOWN -> {
                            handler.postDelayed({
                                Toast.makeText(
                                    activity,
                                    "Continue segurando para abrir as opções de recuperação...",
                                    Toast.LENGTH_SHORT,
                                )
                                    .show()
                            }, 1500)

                            holdRunnable = { showRecoveryAlert(activity) }
                            handler.postDelayed(holdRunnable, 3000)
                        }

                        MotionEvent.ACTION_POINTER_UP, MotionEvent.ACTION_CANCEL -> {
                            holdRunnable?.let { handler.removeCallbacks(it) }
                        }
                    }
                }
            }
        }

        handler.postDelayed({
            hook.unhook()

            handler.postDelayed({
                resetCrashCount()
            }, 5000)
        }, 3000)

        Activity::class.java.method("onDestroy").hook {
            before {
                val activity = param.thisObject as Activity
                if (activity.isFinishing) resetCrashCount()
            }
        }
    }
}
