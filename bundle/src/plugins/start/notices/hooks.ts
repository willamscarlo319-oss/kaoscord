import { useSyncExternalStore } from 'react'
import { instance } from './instance'
import type { NoticesSnapshot } from './state'

const Empty: NoticesSnapshot = {
    notices: [],
    lastReadId: 0,
    unread: 0,
    visible: false,
}

const subscribeNothing = () => () => {}
const readEmpty = () => Empty

export function useNoticesSnapshot(): NoticesSnapshot {
    const { state } = instance
    return useSyncExternalStore(
        state?.subscribe ?? subscribeNothing,
        state?.get ?? readEmpty,
    )
}
