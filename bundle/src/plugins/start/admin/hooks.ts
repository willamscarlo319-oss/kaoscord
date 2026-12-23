import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react'
import { AdminApiError } from './api'
import { client, instance } from './instance'
import type { PanelClient } from './api'
import type { AdminSnapshot } from './state'

const Hidden: AdminSnapshot = { userId: null, visible: false, session: null }
const subscribeNothing = () => () => {}
const readHidden = () => Hidden

export function useAdminSnapshot() {
    const state = instance.state
    return useSyncExternalStore(
        state?.subscribe ?? subscribeNothing,
        state?.get ?? readHidden,
    )
}

export function useAdminVisible() {
    useEffect(() => instance.watcher?.opened(), [])
    return useAdminSnapshot().visible
}

export function usePanel() {
    const snapshot = useAdminSnapshot()
    const { session } = snapshot
    const panel = useMemo(
        () => (session ? client.panel(session.token) : null),
        [session],
    )
    return { snapshot, session, panel }
}

export function expireOn401(error: unknown, userId: string | undefined) {
    if (error instanceof AdminApiError && error.status === 401 && userId)
        instance.state?.clearSession(userId)
}

export const errorText = (error: unknown) =>
    error instanceof Error ? error.message : 'Algo deu errado. Tente de novo'

export function useLoad<T>(load: ((panel: PanelClient) => Promise<T>) | null) {
    const { panel, session } = usePanel()
    const userId = session?.userId
    const [data, setData] = useState<T | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const run = useRef(0)

    const reload = useCallback(async () => {
        if (!panel || !load) return
        const id = ++run.current
        setLoading(true)
        setError(null)
        try {
            const result = await load(panel)
            if (id === run.current) setData(result)
        } catch (failure) {
            if (id !== run.current) return
            setError(errorText(failure))
            expireOn401(failure, userId)
        } finally {
            if (id === run.current) setLoading(false)
        }
    }, [panel, load, userId])

    useEffect(() => {
        void reload()
    }, [reload])

    return { data, error, loading, reload }
}

export function useDebounced<T>(value: T, ms: number) {
    const [current, setCurrent] = useState(value)
    useEffect(() => {
        const timer = setTimeout(() => setCurrent(value), ms)
        return () => clearTimeout(timer)
    }, [value, ms])
    return current
}
