package app.kaoscord.xposed.tweaks.plugins.internal

import android.content.Context
import app.kaoscord.plugins.API_VERSION
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.PluginScope
import app.kaoscord.xposed.DexFinder
import app.kaoscord.xposed.hook
import app.kaoscord.xposed.loadClassOrNull
import app.kaoscord.xposed.method
import java.lang.reflect.Method
import java.lang.reflect.Modifier
import java.util.concurrent.atomic.AtomicBoolean

private val manifest = PluginManifest(
    id = "kaoscord.no-track",
    name = "Sem rastreamento",
    description = "Desativa as análises do Discord e do Sentry, além de outros rastreamentos.",
    author = "KaosCord",
    icon = "AnalyticsIcon",
    version = API_VERSION,
)

internal val noTrackPlugin =
    internalPlugin(manifest, setOf(InternalPluginFlags.INTERNAL, InternalPluginFlags.ENABLED_BY_DEFAULT)) {
        start {

            val crashReportingHooked = classLoader.loadClassOrNull("com.discord.crash_reporting.CrashReporting")?.run {
                runCatching {
                    method("isDisabled").hook {
                        before {
                            log.i("Forced CrashReporting.isDisabled() to true")
                            result = true
                        }
                    }
                }.recoverCatching {
                    method("init", Context::class.java, String::class.java).hook {
                        before {
                            log.i("Blocked CrashReporting initialization")
                            result = null
                        }
                    }
                }.isSuccess
            } ?: false

            if (!crashReportingHooked) {
                findSentryInit()?.hook {
                    before {
                        log.i("Blocked Sentry initialization")
                        result = null
                    }
                } ?: log.e("Unable to find SentryAndroid.init, so crash reporting stays enabled")
            }

            classLoader.loadClassOrNull("io.sentry.android.core.SentryInitProvider")?.apply {
                runCatching {
                    method("onCreate").hook {
                        before {
                            log.i("Blocked SentryInitProvider initialization")
                            result = true
                        }
                    }
                }
            }

            val deepLinks = classLoader.loadClassOrNull("com.discord.deep_link.DeepLinks")
            deepLinks?.apply {
                runCatching {
                    method("init", Context::class.java).hook {
                        before {
                            log.i("Blocked DeepLinks tracking initialization")
                            result = null
                        }
                    }
                }
            }

            if (deepLinks == null) {
                classLoader.loadClassOrNull("com.appsflyer.AppsFlyerLib")?.apply {
                    runCatching { hookAppsFlyerStart(this) }
                        .onFailure { log.e("Unable to block AppsFlyer", it) }
                }
            }
        }
    }

private fun findSentryInit(): Method? = DexFinder.findMethod {
    matcher {
        modifiers(Modifier.STATIC)
        paramTypes("android.content.Context", null, null)
        usingStrings("Fatal error during SentryAndroid.init(...)")
    }
}

private fun PluginScope.hookAppsFlyerStart(appsFlyerLib: Class<*>) {
    val hooked = AtomicBoolean(false)

    appsFlyerLib.method("getInstance").hook {
        after {
            val impl = result?.javaClass ?: return@after
            if (!hooked.compareAndSet(false, true)) return@after

            for (start in impl.declaredMethods.filter { it.name == "start" }) {
                start.hook {
                    before {
                        log.i("Blocked AppsFlyer tracking")
                        result = null
                    }
                }
            }
        }
    }
}
