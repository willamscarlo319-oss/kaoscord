import { createStore } from 'zustand/vanilla'

export interface PluginStoreState {
    ids: string[]
    slots: Record<string, Record<string, number | undefined>>
    defaultFlags: Record<string, number>
    activeSlot: string
    bootSlot: string
    status: Record<string, number>
}

export const pluginStore = createStore<PluginStoreState>(() => ({
    ids: [],
    slots: {},
    defaultFlags: {},
    activeSlot: '',
    bootSlot: '',
    status: {},
}))

export function hydrateSlots(
    slots: Record<string, Record<string, number | undefined>>,
    activeSlot: string,
    bootSlot: string,
) {
    pluginStore.setState({ slots, activeSlot, bootSlot })
}

export function addPlugin(id: string, defaultFlags: number) {
    pluginStore.setState(state => ({
        ids: state.ids.includes(id) ? state.ids : [...state.ids, id],
        defaultFlags: { ...state.defaultFlags, [id]: defaultFlags },
        status: { ...state.status, [id]: 0 },
    }))
}

export function removePlugin(id: string) {
    pluginStore.setState(state => {
        const slots: PluginStoreState['slots'] = {}
        for (const slot in state.slots) {
            const flags = { ...state.slots[slot] }
            delete flags[id]
            slots[slot] = flags
        }

        const status = { ...state.status }
        delete status[id]

        const defaultFlags = { ...state.defaultFlags }
        delete defaultFlags[id]

        return {
            ids: state.ids.filter(other => other !== id),
            slots,
            defaultFlags,
            status,
        }
    })
}

export function resolveFlags(
    state: PluginStoreState,
    slot: string,
    id: string,
): number {
    return state.slots[slot]?.[id] ?? state.defaultFlags[id] ?? 0
}

export function getFlags(slot: string, id: string): number {
    return resolveFlags(pluginStore.getState(), slot, id)
}

export function getDefaultFlags(id: string): number {
    return pluginStore.getState().defaultFlags[id] ?? 0
}

export function getBootFlags(id: string): number {
    const state = pluginStore.getState()
    return resolveFlags(state, state.bootSlot, id)
}

export function setFlags(slot: string, id: string, flags: number): boolean {
    if (pluginStore.getState().slots[slot]?.[id] === flags) return false

    pluginStore.setState(state => ({
        slots: withFlags(state, slot, id, flags),
    }))

    return true
}

function withFlags(
    state: PluginStoreState,
    slot: string,
    id: string,
    flags: number,
): PluginStoreState['slots'] {
    return {
        ...state.slots,
        [slot]: { ...state.slots[slot], [id]: flags },
    }
}

export function getStatus(id: string): number {
    return pluginStore.getState().status[id] ?? 0
}

export function setStatus(id: string, status: number) {
    pluginStore.setState(state => ({
        status: { ...state.status, [id]: status },
    }))
}
