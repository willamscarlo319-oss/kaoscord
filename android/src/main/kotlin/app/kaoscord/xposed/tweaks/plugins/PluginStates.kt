package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.bridge.asDelegate
import app.kaoscord.plugins.PluginFlags
import app.kaoscord.plugins.PluginStateSlot
import app.kaoscord.plugins.PluginStatesStore
import app.kaoscord.plugins.pluginFlagsFromJSPayload
import app.kaoscord.plugins.toJSPayload
import app.kaoscord.xposed.api.HostScope
import app.kaoscord.xposed.tweak

val pluginStates by tweak {
    val paths = pluginPaths(appInfo.dataDir)

    pluginSystemMethod("kaoscord.plugins.states.read") {
        PluginStatesStore.ensureLoaded(paths)
        PluginStatesStore.toJSPayload()
    }

    pluginSystemMethod("kaoscord.plugins.states.getSlots") {
        PluginStatesStore.ensureLoaded(paths)
        buildMap {
            put("active", PluginStatesStore.activeSlotId)
            PluginStatesStore.oneShotSlotId?.let { put("oneShot", it) }
            put("slots", PluginStatesStore.persistentSlotIds(paths))
        }
    }

    pluginSystemMethod("kaoscord.plugins.states.setActiveSlot") { args ->
        val argv = args.asDelegate()
        val slot by argv.string()
        val oneShot by argv.booleanOrNull()

        PluginStatesStore.setActiveSlot(paths, slot, oneShot == true)
        null
    }

    pluginSystemMethod("kaoscord.plugins.states.update") { args ->
        val argv = args.asDelegate()
        val slotId by argv.string()
        val pluginId by argv.string()
        val states by argv.hashMap()

        val newFlags = pluginFlagsFromJSPayload(states)
        PluginStatesStore.ensureLoaded(paths)
        PluginStatesStore.slot(slotId)?.write(pluginId, newFlags)
        newFlags.toJSPayload()
    }
}

context(host: HostScope)
internal suspend fun writeSlotFlags(slot: PluginStateSlot, pluginId: String, flags: Set<PluginFlags>) {
    slot.write(pluginId, flags)
    sendStateToJS(slot.id, pluginId, flags)
}
