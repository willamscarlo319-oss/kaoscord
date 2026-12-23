package app.kaoscord.xposed.tweaks.base

import android.content.res.AssetManager
import android.content.res.XModuleResources
import app.kaoscord.xposed.*
import de.robv.android.xposed.XposedBridge
import java.lang.reflect.Method
import java.util.concurrent.CopyOnWriteArrayList

lateinit var resources: XModuleResources

fun interface ScriptInjector {
    fun inject(scope: InjectorScope)
}

class InjectorScope internal constructor(
    private val tweak: Tweak,
    private val hookScope: HookScope,
    private val loadScriptFromAssets: Method,
    private val loadScriptFromFile: Method,
) {
    val tweakLog get() = tweak.log

    fun runAsset(name: String) {
        if (!::resources.isInitialized) {
            resources = XModuleResources.createInstance(tweak.modulePath, null)
        }
        XposedBridge.invokeOriginalMethod(
            loadScriptFromAssets,
            hookScope.thisObject,
            arrayOf(resources.assets, name, loadSynchronously),
        )
    }

    fun runFile(absolutePath: String) {
        XposedBridge.invokeOriginalMethod(
            loadScriptFromFile,
            hookScope.thisObject,
            arrayOf(absolutePath, absolutePath, loadSynchronously),
        )
    }

    val loadSynchronously: Any? get() = hookScope.args[2]
}

private val injectors = CopyOnWriteArrayList<ScriptInjector>()

fun registerScriptInjector(injector: ScriptInjector) {
    injectors += injector
}

private val scriptAssetsInjector = ScriptInjector { scope ->
    for (asset in scriptAssets) scope.runAsset(asset)
}

val scriptLoader by tweak {
    if (!injectors.contains(scriptAssetsInjector)) injectors.add(0, scriptAssetsInjector)

    val delegate = classLoader.loadClassOrNull($$"com.facebook.react.runtime.ReactInstance$loadJSBundle$1")
        ?: findBundleLoaderDelegate()
        ?: run {
            log.e("Unable to find the JSBundleLoaderDelegate used by ReactInstance")
            return@tweak
        }

    hookLoader(delegate)
}

private fun findBundleLoaderDelegate(): Class<*>? = DexFinder.findMethod {
    matcher {
        declaredClass { addInterface("com.facebook.react.bridge.JSBundleLoaderDelegate") }
        name("loadScriptFromFile")
        addInvoke { declaredClass("com.facebook.react.runtime.ReactInstance") }
    }
}?.declaringClass

private fun Tweak.hookLoader(instance: Class<*>) {
    try {
        val loadScriptFromAssets = instance.method(
            "loadScriptFromAssets",
            AssetManager::class.java,
            String::class.java,
            Boolean::class.javaPrimitiveType,
        )

        val loadScriptFromFile = instance.method(
            "loadScriptFromFile",
            String::class.java,
            String::class.java,
            Boolean::class.javaPrimitiveType,
        )

        loadScriptFromAssets.hook {
            before {
                log.d("Received call to loadScriptFromAssets: ${args[1]} (sync: ${args[2]})")
                runInjectors(this@hookLoader, loadScriptFromAssets, loadScriptFromFile)
            }
        }

        loadScriptFromFile.hook {
            before {
                log.d("Received call to loadScriptFromFile: ${args[0]} (sync: ${args[2]})")
                runInjectors(this@hookLoader, loadScriptFromAssets, loadScriptFromFile)
            }
        }
    } catch (e: Exception) {
        log.e("Failed to hook script loading methods in ${instance.name}", e)
    }
}

fun HookScope.runInjectors(tweak: Tweak, loadScriptFromAssets: Method, loadScriptFromFile: Method) {
    val scope = InjectorScope(tweak, this, loadScriptFromAssets, loadScriptFromFile)
    for (injector in injectors) {
        try {
            injector.inject(scope)
        } catch (e: Throwable) {
            tweak.log.e("ScriptInjector threw: ${injector::class.java.name}", e)
        }
    }
}
