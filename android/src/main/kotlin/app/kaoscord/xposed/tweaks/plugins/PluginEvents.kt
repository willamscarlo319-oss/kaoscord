package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.plugins.PluginFlags
import app.kaoscord.plugins.pluginLog
import app.kaoscord.plugins.toJSPayload
import app.kaoscord.xposed.api.HostScope
import app.kaoscord.xposed.api.callJSMethod
import app.kaoscord.xposed.runSuspendCatching
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeout
import kotlin.time.Duration.Companion.seconds

internal object PluginEvents {
    const val DOWNLOAD_PROGRESS = "kaoscord.plugins.events.downloadProgress"
    const val PLUGIN_INSTALL_FILE_READY = "kaoscord.plugins.events.pluginInstallFileReady"
    const val PLUGIN_INSTALL_RESULT = "kaoscord.plugins.events.pluginInstallResult"
    const val PLUGIN_UPDATED = "kaoscord.plugins.events.pluginUpdated"
    const val PLUGIN_ERRORED = "kaoscord.plugins.events.pluginErrored"
    const val REPO_STATE_UPDATE = "kaoscord.plugins.events.repoStateUpdate"

    const val DEPENDENCIES_UPDATED = "kaoscord.plugins.events.dependenciesUpdated"
}

private const val STATE_UPDATE = "kaoscord.plugins.states.update"

private const val PLUGIN_STOPPING = "kaoscord.plugins.stopping"

private val JS_STOP_TIMEOUT = 10.seconds

private val JS_STATE_TIMEOUT = 5.seconds

context(host: HostScope)
internal suspend fun letJSStopPluginFirst(pluginId: String): Boolean = host.bridge.isReady && runSuspendCatching {
    withTimeout(JS_STOP_TIMEOUT) { host.callJSMethod(PLUGIN_STOPPING, listOf(pluginId)) }
}
    .onFailure { pluginLog.w("JS failed to stop $pluginId in time; stopping the native half anyway", it) }
    .isSuccess

context(host: HostScope)
internal fun emitPluginEvent(name: String, payload: Map<String, Any?>) {
    pluginJobScope.launch {
        runSuspendCatching { host.callJSMethod(name, listOf(payload)) }
            .onFailure { pluginLog.e("Failed to emit $name", it) }
    }
}

context(host: HostScope)
internal fun emitDependencyGraphUpdate() {
    val graph = pluginRegistry.dependencies
    emitPluginEvent(
        PluginEvents.DEPENDENCIES_UPDATED,
        mapOf(
            "unsatisfiedOptionalDependencies" to pluginRegistry.factories.keys
                .associateWith { graph.unsatisfiedOptionalDependencies(it).toList() },
        ),
    )
}

context(host: HostScope)
internal suspend fun sendStateToJS(slotId: String, pluginId: String, flags: Set<PluginFlags>) {
    runSuspendCatching {
        withTimeout(JS_STATE_TIMEOUT) { host.callJSMethod(STATE_UPDATE, listOf(slotId, pluginId, flags.toJSPayload())) }
    }
        .onFailure { pluginLog.e("Failed to send state of $pluginId in slot '$slotId'", it) }
}
