import { registerJSMethod } from '@kaoscord/modules/native'
import { exists, rm } from '@kaoscord/modules/native/fs'
import { pluginStorageDirFor } from '../constants'
import { defaultsOnlySlot, PluginFlags } from './constants'
import { pEmitter } from './emitter'
import { callPluginSystemMethod, callPluginSystemMethodSync } from './native'
import { getInternalPluginMeta, pList } from './registry'
import * as store from './store'
import type { Plugin, PluginManifest } from '../types'
import type { PluginSystemErrorPayload } from './errors'
import type { AnyPlugin, PluginSlotStates, PluginStateObject } from './types'

const Flag = PluginFlags
const PersistedFlags = Flag.Enabled | Flag.RequiredByUser
const WireFlags = PersistedFlags | Flag.PendingReload | Flag.StartedLate

const StateUpdateMethod = 'kaoscord.plugins.states.update'

const slotInfo = callPluginSystemMethodSync(
    'kaoscord.plugins.states.getSlots',
    [],
)
const slotStates: PluginSlotStates = callPluginSystemMethodSync(
    'kaoscord.plugins.states.read',
    [],
)

export const ActiveSlot = slotInfo.active
export const BootSlot = slotInfo.oneShot ?? slotInfo.active
export const isDefaultsOnlyBoot = BootSlot === defaultsOnlySlot

const hydrated: Record<string, Record<string, number>> = {}
for (const slot in slotStates) {
    const flags: Record<string, number> = {}
    for (const id in slotStates[slot])
        flags[id] = pluginStateToFlags(slotStates[slot]![id]!)
    hydrated[slot] = flags
}
hydrated[ActiveSlot] ??= {}
hydrated[BootSlot] ??= {}
store.hydrateSlots(hydrated, ActiveSlot, BootSlot)

export function isPluginEnabledInActiveSlot(plugin: AnyPlugin): boolean {
    return Boolean(
        store.getFlags(ActiveSlot, plugin.manifest.id) & Flag.Enabled,
    )
}

export function isPluginRequiredByUserInActiveSlot(plugin: AnyPlugin): boolean {
    return Boolean(
        store.getFlags(ActiveSlot, plugin.manifest.id) & Flag.RequiredByUser,
    )
}

export function isPluginEnabledByDefault(plugin: AnyPlugin): boolean {
    return Boolean(store.getDefaultFlags(plugin.manifest.id) & Flag.Enabled)
}

export function pluginStateToFlags(state: PluginStateObject): number {
    return (
        (state.enabled ? Flag.Enabled : 0) |
        (state.pendingReload ? Flag.PendingReload : 0) |
        (state.startedLate ? Flag.StartedLate : 0) |
        (state.requiredByUser ? Flag.RequiredByUser : 0)
    )
}

export function flagsToPluginState(flags: number): PluginStateObject {
    return {
        enabled: Boolean(flags & Flag.Enabled),
        pendingReload: Boolean(flags & Flag.PendingReload),
        startedLate: Boolean(flags & Flag.StartedLate),
        requiredByUser: Boolean(flags & Flag.RequiredByUser),
    }
}

registerJSMethod(StateUpdateMethod, (slot, id, state) => {
    const flags = pluginStateToFlags(state as PluginStateObject)

    if (slot === BootSlot)
        applyFlagsFromNative(id as PluginManifest['id'], flags)
    else adoptSlotFlags(slot as string, id as PluginManifest['id'], flags)
})

registerJSMethod(
    'kaoscord.plugins.events.pluginErrored',
    (id: string, errors: PluginSystemErrorPayload[]) => {
        const plugin = pList.get(id)
        if (!plugin) return

        getInternalPluginMeta(plugin).nativeErrors = Object.freeze(errors)
        pEmitter.emit('metadataUpdate', plugin)
    },
)

function applyFlagsFromNative(id: PluginManifest['id'], flags: number) {
    const plugin = pList.get(id)
    if (!plugin) return

    adoptSlotFlags(
        BootSlot,
        id,
        (getInternalPluginMeta(plugin).flags & ~WireFlags) | flags,
    )
}

export function adoptSlotFlags(
    slot: string,
    id: PluginManifest['id'],
    flags: number,
) {
    const plugin = pList.get(id)
    if (!plugin) return
    if (!store.setFlags(slot, id, flags)) return

    pEmitter.emit('stateUpdate', plugin)
}

export function addPluginFlags(plugin: AnyPlugin, flags: number) {
    const { id } = plugin.manifest
    const current = getInternalPluginMeta(plugin).flags
    const next = current | flags

    if (next === current) return

    if ((next & WireFlags) === (current & WireFlags)) {
        adoptSlotFlags(BootSlot, id, next)
        return
    }

    const answer = callPluginSystemMethodSync(StateUpdateMethod, [
        BootSlot,
        id,
        flagsToPluginState(next),
    ])

    adoptSlotFlags(
        BootSlot,
        id,
        (next & ~WireFlags) | pluginStateToFlags(answer),
    )
}

export function adoptPluginFlags(plugin: AnyPlugin, flags: number) {
    const { id } = plugin.manifest
    adoptSlotFlags(BootSlot, id, getInternalPluginMeta(plugin).flags | flags)
}

export async function writePluginEnabledState(
    plugin: AnyPlugin,
    enabled: boolean,
    requiredByUser: boolean,
) {
    await callPluginSystemMethod('kaoscord.plugins.setEnabled', [
        plugin.manifest.id,
        enabled,
        requiredByUser,
    ])
}

export async function deleteStorageForPlugin(plugin: Plugin<any, any>) {
    const dir = pluginStorageDirFor(plugin.manifest.id)

    if (await exists(dir)) await rm(dir)
}

export function setActiveSlot(slot: string, oneShot?: boolean) {
    callPluginSystemMethodSync('kaoscord.plugins.states.setActiveSlot', [
        slot,
        oneShot,
    ])
}

export function requestNextBootDefaultsOnly() {
    setActiveSlot(defaultsOnlySlot, true)
}

declare module '@kaoscord/modules/native' {
    interface NativeMethods {
        'kaoscord.plugins.restart': [[id: PluginManifest['id']], null]
        'kaoscord.plugins.stop': [[id: PluginManifest['id']], null]
        'kaoscord.plugins.states.read': [[], PluginSlotStates]
        'kaoscord.plugins.states.getSlots': [
            [],
            { active: string; oneShot?: string; slots: string[] },
        ]
        'kaoscord.plugins.states.setActiveSlot': [
            [slot: string, oneShot?: boolean],
            null,
        ]
        'kaoscord.plugins.setEnabled': [
            [
                id: PluginManifest['id'],
                enabled: boolean,
                requiredByUser: boolean,
            ],
            null,
        ]
        'kaoscord.plugins.states.update': [
            [slot: string, id: PluginManifest['id'], state: PluginStateObject],
            PluginStateObject,
        ]
    }
}
