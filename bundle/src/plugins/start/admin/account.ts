import { createRetry } from './retry'
import type { Session } from './api'
import type { AdminState } from './state'

export interface CurrentUser {
    id: string
    username?: string
}

interface LogoutEvent {
    type?: string
    isSwitchingAccount?: boolean
}

interface Options {
    state: Pick<AdminState, 'get' | 'setUser' | 'setStaff' | 'clearSession'>
    currentUser(): CurrentUser | null | undefined
    report(user: CurrentUser): Promise<{ staff: boolean }>
    endSession(session: Session): void
}

export const ConnectedMaxAge = 10 * 60 * 1000
export const OpenedMaxAge = 30 * 1000

export function createAccountWatcher({
    state,
    currentUser,
    report,
    endSession,
}: Options) {
    const checkedAt = new Map<string, number>()
    let maxAge = ConnectedMaxAge

    const check = createRetry(async () => {
        const user = currentUser()
        state.setUser(user?.id ?? null)
        if (!user) throw new Error('A conta ainda não carregou')
        const last = checkedAt.get(user.id)
        if (last !== undefined && Date.now() - last < maxAge) return
        const { staff } = await report(user)
        checkedAt.set(user.id, Date.now())
        state.setStaff(user.id, staff)
    })

    const start = (age: number) => {
        maxAge = age
        check.start()
    }

    return {
        connected: () => start(ConnectedMaxAge),
        opened() {
            if (!state.get().visible) start(OpenedMaxAge)
        },
        left(event?: LogoutEvent) {
            check.stop()
            const { userId, session } = state.get()
            if (userId && session && !event?.isSwitchingAccount) {
                endSession(session)
                state.clearSession(userId)
            }
            state.setUser(null)
        },
        stop: check.stop,
    }
}

export type AccountWatcher = ReturnType<typeof createAccountWatcher>
