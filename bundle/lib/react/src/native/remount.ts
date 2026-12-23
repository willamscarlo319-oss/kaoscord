import { React } from '..'
import type { ComponentType } from 'react'

const listeners = new Set<() => void>()
let key = 0
let wrapped = false

const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

const getKey = () => key

export function isAppRemountable() {
    return wrapped
}

export function remountApp() {
    if (!wrapped) return false
    key++
    for (const listener of listeners) listener()
    return true
}

export function withRemount<P extends object>(Component: ComponentType<P>) {
    wrapped = true

    function KaosCordRoot(props: P) {
        const current = React.useSyncExternalStore(subscribe, getKey)
        return React.createElement(Component, { ...props, key: current })
    }

    return KaosCordRoot
}
