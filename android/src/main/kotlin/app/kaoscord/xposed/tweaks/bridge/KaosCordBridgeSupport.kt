package app.kaoscord.xposed.tweaks.bridge

import app.kaoscord.Logger
import app.kaoscord.bridge.KaosCordBridge
import app.kaoscord.logger
import app.kaoscord.xposed.*
import app.kaoscord.xposed.tweaks.bridge.KaosCordBridgeRegistry.dispatchScope
import app.kaoscord.xposed.tweaks.bridge.KaosCordBridgeRegistry.toNativeObject
import de.robv.android.xposed.XposedBridge.hookAllConstructors
import de.robv.android.xposed.XposedHelpers.getStaticObjectField
import kotlinx.coroutines.*
import java.lang.ref.WeakReference
import java.lang.reflect.Method
import java.util.concurrent.ConcurrentHashMap

typealias MethodCallback = (args: List<Any?>) -> Any?
typealias AsyncMethodCallback = suspend (args: List<Any?>) -> Any?

object KaosCordBridgeRegistry : KaosCordBridge {
    internal val log: Logger = logger("kaoscordBridge")

    private val methods: MutableMap<String, MethodCallback> = ConcurrentHashMap()
    private val asyncMethods: MutableMap<String, AsyncMethodCallback> = ConcurrentHashMap()

    private val jsCallReturns = JSCallReturns()
    private val jsCallableLock = Any()

    private val dispatchScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @Volatile
    private var reactInstance: WeakReference<Any>? = null

    @Volatile
    private var reactInstanceCallFunctionOnModule: Method? = null

    @Volatile
    private var argumentsMakeNativeObject: Method? = null

    @Volatile
    private var argumentsInstance: Any? = null

    @Volatile
    private var readableMapToHashMap: Method? = null

    internal const val JS_CALLABLE_MODULE_NAME = "KaosCordBridge"

    private const val JS_CALL_ID_KEY = "__kaoscordCallId"
    internal const val NATIVE_CALL_DATA_KEY = "kaoscord"
    internal const val NATIVE_METHOD_NAME_KEY = "method"
    internal const val NATIVE_METHOD_ARGS_KEY = "args"

    override val isReady: Boolean
        get() = reactInstanceCallFunctionOnModule != null && reactInstance?.get() != null

    override fun registerMethod(name: String, handler: MethodCallback) {
        if (methods.containsKey(name) || asyncMethods.containsKey(name)) {
            log.w("Bridge method already exists and will be overridden: $name")
        }
        methods[name] = handler
    }

    override fun registerAsyncMethod(name: String, handler: AsyncMethodCallback) {
        if (methods.containsKey(name) || asyncMethods.containsKey(name)) {
            log.w("Bridge method already exists and will be overridden: $name")
        }
        asyncMethods[name] = handler
    }

    override suspend fun callJSMethod(name: String, args: List<Any?>): Any? {
        val callFn = reactInstanceCallFunctionOnModule
            ?: error("Bridge not ready; no captured method ReactInstance.callFunctionOnModule")
        val instance = reactInstance?.get()
            ?: error("Bridge not ready; no captured ReactInstance")

        val (id, deferred) = synchronized(jsCallableLock) {
            val call = jsCallReturns.register()
            try {
                callFn.invoke(
                    instance,
                    JS_CALLABLE_MODULE_NAME,
                    name,
                    (args + mapOf(JS_CALL_ID_KEY to call.first.toDouble())).toNativeObject(),
                )
            } catch (e: Throwable) {
                jsCallReturns.forget(call.first)
                throw e
            }
            call
        }
        try {
            return deferred.await()
        } finally {
            if (!deferred.isCompleted) jsCallReturns.forget(id)
        }
    }

    internal fun clearMethods() {
        methods.clear()
        asyncMethods.clear()
    }

    internal fun captureReactInstance(instance: Any) {
        reactInstance = WeakReference(instance)
    }

    internal fun setReflectiveMethods(
        callFunctionOnModule: Method,
        argumentsInstance: Any?,
        makeNativeObject: Method,
        toHashMap: Method,
    ) {
        reactInstanceCallFunctionOnModule = callFunctionOnModule
        KaosCordBridgeRegistry.argumentsInstance = argumentsInstance
        argumentsMakeNativeObject = makeNativeObject
        readableMapToHashMap = toHashMap
    }

    @Suppress("UNCHECKED_CAST")
    internal fun tryDispatchNative(rawCallData: Any): Map<String, Any?>? {
        val hm = readableMapToHashMap?.invoke(rawCallData) as? HashMap<String, Any?> ?: return null
        val callData = hm[NATIVE_CALL_DATA_KEY] as? HashMap<String, Any?> ?: return null

        return try {
            val name = callData[NATIVE_METHOD_NAME_KEY] as? String
                ?: throw Error("Invalid native bridge call data")
            val handler = methods[name] ?: throw Error(
                if (name in asyncMethods) {
                    "Native bridge method is async-only: $name"
                } else {
                    "Native bridge method not registered: $name"
                },
            )
            val args = callData[NATIVE_METHOD_ARGS_KEY] as? List<Any?>
                ?: throw Error("Invalid native bridge args (expected List)")

            val result = handler(args).toNativeObject()
            mapOf("result" to result)
        } catch (e: Throwable) {
            mapOf("error" to e.stackTraceToString())
        }
    }

    @Suppress("UNCHECKED_CAST")
    internal fun tryDispatchNativeAsync(rawCallData: Any, complete: (Map<String, Any?>) -> Unit): Boolean {
        val hm = readableMapToHashMap?.invoke(rawCallData) as? HashMap<String, Any?> ?: return false
        val callData = hm[NATIVE_CALL_DATA_KEY] as? HashMap<String, Any?> ?: return false

        try {
            val name = callData[NATIVE_METHOD_NAME_KEY] as? String
                ?: throw Error("Invalid native bridge call data")
            val args = callData[NATIVE_METHOD_ARGS_KEY] as? List<Any?>
                ?: throw Error("Invalid native bridge args (expected List)")

            val asyncHandler = asyncMethods[name]
            if (asyncHandler != null) {
                dispatchScope.launch {
                    val response = try {
                        mapOf("result" to asyncHandler(args).toNativeObject())
                    } catch (e: Throwable) {
                        mapOf("error" to e.stackTraceToString())
                    }
                    try {
                        complete(response)
                    } catch (e: Throwable) {
                        log.e("Failed to deliver async bridge result for $name", e)
                    }
                }
            } else {
                val handler = methods[name] ?: throw Error("Native bridge method not registered: $name")
                complete(mapOf("result" to handler(args).toNativeObject()))
            }
        } catch (e: Throwable) {
            complete(mapOf("error" to e.stackTraceToString()))
        }
        return true
    }

    internal fun completeJSCallable(id: Long?, result: Any?, error: Any?) = jsCallReturns.complete(id, result, error)

    internal fun Any?.toNativeObject(): Any? {
        val value = if (this == Unit) null else this
        val makeNativeObject = argumentsMakeNativeObject ?: return value
        return makeNativeObject.invoke(argumentsInstance, value)
    }
}

val kaoscordBridgeSupport by tweak {
    KaosCordBridgeRegistry.clearMethods()

    val arguments = classLoader.loadClass("com.facebook.react.bridge.Arguments")
    val readableMap = classLoader.loadClass("com.facebook.react.bridge.ReadableMap")
    val promise = classLoader.loadClass("com.facebook.react.bridge.Promise")

    val promiseResolve = promise.method("resolve", Any::class.java)
    val makeNativeObject = arguments.method("makeNativeObject", Any::class.java)
    val toHashMap = readableMap.method("toHashMap")
    val reactInstanceClass = classLoader.loadClass("com.facebook.react.runtime.ReactInstance")
    val nativeArrayClass = classLoader.loadClass("com.facebook.react.bridge.NativeArray")
    val callFunctionOnModule = reactInstanceClass.method(
        "callFunctionOnModule",
        String::class.java,
        String::class.java,
        nativeArrayClass,
    )

    KaosCordBridgeRegistry.setReflectiveMethods(
        callFunctionOnModule,
        runCatching { getStaticObjectField(arguments, "INSTANCE") }.getOrNull(),
        makeNativeObject,
        toHashMap,
    )

    runCatching {
        classLoader.loadClass("com.horcrux.svg.RNSVGRenderableManager")
            .method("getBBox", Double::class.javaObjectType, readableMap)
            .hook {
                before {
                    val callData = args[1] ?: return@before
                    val response = KaosCordBridgeRegistry.tryDispatchNative(callData) ?: return@before
                    result = runCatching { response.toNativeObject() }.getOrNull()
                }
            }
    }.onFailure { log.w("RNSVGRenderableManager not available; getBBox bridge path disabled.") }

    classLoader.loadClass("com.facebook.react.modules.blob.FileReaderModule")
        .method("readAsDataURL", readableMap, promise)
        .hook {
            before {
                val callData = args[0] ?: return@before
                val promiseObj = args[1]!!
                val handled = KaosCordBridgeRegistry.tryDispatchNativeAsync(callData) { response ->
                    promiseResolve.invoke(promiseObj, runCatching { response.toNativeObject() }.getOrNull())
                }
                if (handled) result = null
            }
        }

    hookAllConstructors(
        reactInstanceClass,
        methodHook {
            after {
                log.i("Captured ReactInstance for KaosCordBridge")
                KaosCordBridgeRegistry.captureReactInstance(thisObject!!)
            }
        }.build(),
    )

    KaosCordBridgeRegistry.registerMethod("kaoscord.__callableReturn") { args ->
        @Suppress("UNCHECKED_CAST")
        val data = args.firstOrNull() as? Map<String, Any?> ?: emptyMap()
        KaosCordBridgeRegistry.completeJSCallable(
            id = (data["id"] as? Number)?.toLong(),
            result = data["result"],
            error = data["error"],
        )
        null
    }

    KaosCordBridgeRegistry.registerMethod("kaoscord.info") {
        mapOf(
            "name" to KaosCordConstants.LOADER_NAME,
            "version" to KaosCordConstants.LOADER_VERSION,
        )
    }
}
