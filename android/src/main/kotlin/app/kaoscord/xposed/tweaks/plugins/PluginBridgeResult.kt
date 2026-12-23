package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.core.toNativeMap
import app.kaoscord.plugins.PluginError
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.toJSPayload
import app.kaoscord.plugins.toPluginError
import app.kaoscord.xposed.api.HostScope
import app.kaoscord.xposed.api.registerNativeAsyncMethod
import app.kaoscord.xposed.api.registerNativeMethod
import app.kaoscord.xposed.tweaks.bridge.KaosCordBridgeRegistry.toNativeObject

internal fun PluginError.toJSPayload(): Map<String, Any?> = toNativeMap()

internal fun Any?.toJSPayload(): Map<String, Any?> = mapOf("result" to this?.toNativeObject())

internal fun Throwable.toJSPayload(): Map<String, Any?> {
    val fallback = if (this is IllegalArgumentException) PluginErrorCodes.INVALID_ARGUMENT else PluginErrorCodes.UNKNOWN
    return mapOf("error" to toPluginError(fallback).toJSPayload())
}

internal fun HostScope.pluginSystemMethod(name: String, handler: (args: List<Any?>) -> Any?) =
    registerNativeMethod(name) { args ->
        try {
            handler(args).toJSPayload()
        } catch (e: Throwable) {
            e.toJSPayload()
        }
    }

internal fun HostScope.pluginSystemAsyncMethod(name: String, handler: suspend (args: List<Any?>) -> Any?) =
    registerNativeAsyncMethod(name) { args ->
        try {
            handler(args).toJSPayload()
        } catch (e: Throwable) {
            e.toJSPayload()
        }
    }
