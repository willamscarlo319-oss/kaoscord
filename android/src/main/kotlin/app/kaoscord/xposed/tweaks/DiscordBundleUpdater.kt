package app.kaoscord.xposed.tweaks

import app.kaoscord.xposed.DexFinder
import app.kaoscord.xposed.loadClassOrNull
import app.kaoscord.xposed.method
import org.luckypray.dexkit.wrap.DexMethod
import java.lang.reflect.Method
import java.lang.reflect.Modifier

internal class DiscordBundleUpdater(private val classLoader: ClassLoader) {
    private val legacyClass by lazy { classLoader.loadClassOrNull(LEGACY_CLASS) }

    val updaterClass: Class<*>? by lazy {
        legacyClass ?: DexFinder.findClass {
            matcher { usingStrings(BUNDLE_PATH_KEY, "in_progress_ota_commit") }
        }
    }

    val getBundle: Method? by lazy {
        legacyClass?.let { runCatching { it.method("getBundle") }.getOrNull() }
            ?: updaterClass?.let { updater ->
                DexFinder.findMethod {
                    matcher {
                        declaredClass(updater.name)
                        paramCount(0)
                        usingEqStrings(BUNDLE_PATH_KEY, "key_android_js_bundle_release_name")
                    }
                }
            }
    }

    val getOtaCommit: Method? by lazy {
        legacyClass?.let { runCatching { it.method("getExistingOtaCommit") }.getOrNull() }
            ?: getBundle?.let { getBundle ->
                DexFinder.findMethod {
                    matcher {
                        declaredClass(getBundle.declaringClass.name)
                        paramCount(0)
                        returnType("java.lang.String")
                        addInvoke(DexMethod(getBundle).serialize())
                    }
                }
            }
    }

    val checkForUpdate: Method? by lazy {
        legacyClass?.let {
            runCatching {
                val function0 = classLoader.loadClass("kotlin.jvm.functions.Function0")
                it.method("checkForUpdate", Int::class.javaPrimitiveType, function0)
            }.getOrNull()
        } ?: updaterClass?.let { updater ->
            DexFinder.findMethod {
                matcher {
                    declaredClass(updater.name)
                    modifiers(Modifier.STATIC)
                    returnType("java.util.concurrent.Future")
                }
            }
        }
    }

    private companion object {
        const val LEGACY_CLASS = "com.discord.bundle_updater.BundleUpdater"
        const val BUNDLE_PATH_KEY = "key_android_js_bundle"
    }
}
