import { useSyncExternalStore } from 'react'

export function createBusyTracker() {
    const busy = new Set<string>()
    const listeners = new Set<() => void>()
    const notify = () => {
        for (const listener of listeners) listener()
    }

    return {
        isBusy: (id: string) => busy.has(id),
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        async run(id: string, work: () => Promise<unknown>) {
            if (busy.has(id)) return
            busy.add(id)
            notify()
            try {
                await work()
            } finally {
                busy.delete(id)
                notify()
            }
        },
    }
}

export const pluginToggles = createBusyTracker()

export const usePluginToggleBusy = (id: string) =>
    useSyncExternalStore(pluginToggles.subscribe, () =>
        pluginToggles.isBusy(id),
    )
