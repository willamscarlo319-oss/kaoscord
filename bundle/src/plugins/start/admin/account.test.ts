import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountWatcher, OpenedMaxAge } from './account'
import { RetryDelays } from './retry'
import { createAdminState } from './state'
import type { Session } from './api'

const owner = { id: '1433132601270468768', username: 'dono' }
const other = { id: '222222222222222222', username: 'outra' }

const session: Session = {
    token: 't'.repeat(43),
    role: 'owner',
    userId: owner.id,
    username: owner.username,
}

function setup(sessions: Record<string, Session> = {}) {
    const team = new Set<string>()
    const current: { user: typeof owner | undefined } = { user: owner }
    const state = createAdminState({ sessions, save: () => {} })
    const report = vi.fn(async (user: typeof owner) => ({
        staff: team.has(user.id),
    }))
    const endSession = vi.fn()
    const watcher = createAccountWatcher({
        state,
        report,
        endSession,
        currentUser: () => current.user,
    })
    return { team, current, state, report, endSession, watcher }
}

const settle = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('troca de conta', () => {
    it('ir para outra conta e voltar mantém a sessão', async () => {
        const { team, current, state, endSession, watcher } = setup({
            [owner.id]: session,
        })
        team.add(owner.id)
        watcher.connected()
        await settle()

        watcher.left({ isSwitchingAccount: true })
        expect(state.get().visible).toBe(false)
        current.user = other
        watcher.connected()
        await settle()
        expect(state.get()).toMatchObject({ visible: false, session: null })

        watcher.left({ isSwitchingAccount: true })
        current.user = owner
        watcher.connected()
        await settle()
        expect(state.get()).toMatchObject({ visible: true, session })
        expect(endSession).not.toHaveBeenCalled()
    })

    it('sair da conta de verdade encerra a sessão', async () => {
        const { team, state, endSession, watcher } = setup({
            [owner.id]: session,
        })
        team.add(owner.id)
        watcher.connected()
        await settle()
        watcher.left({})
        expect(endSession).toHaveBeenCalledWith(session)
        state.setUser(owner.id)
        expect(state.get().session).toBeNull()
    })
})

describe('menu da equipe', () => {
    it('abrir as configurações mostra o menu para quem acabou de virar admin', async () => {
        const { team, state, report, watcher } = setup()
        watcher.connected()
        await settle()
        expect(state.get().visible).toBe(false)

        team.add(owner.id)
        await vi.advanceTimersByTimeAsync(OpenedMaxAge)
        watcher.opened()
        await settle()
        expect(state.get().visible).toBe(true)

        watcher.opened()
        await settle()
        expect(report).toHaveBeenCalledTimes(2)
    })

    it('abrir várias vezes seguidas não repete a pergunta', async () => {
        const { report, watcher } = setup()
        watcher.connected()
        await settle()
        watcher.opened()
        watcher.opened()
        await settle()
        expect(report).toHaveBeenCalledTimes(1)
    })

    it('reconectar logo depois não repete a pergunta', async () => {
        const { report, watcher } = setup()
        watcher.connected()
        await settle()
        await vi.advanceTimersByTimeAsync(OpenedMaxAge)
        watcher.connected()
        await settle()
        expect(report).toHaveBeenCalledTimes(1)
    })

    it('tenta de novo quando a conta ainda não carregou', async () => {
        const { team, current, state, watcher } = setup()
        team.add(owner.id)
        current.user = undefined
        watcher.connected()
        await settle()
        current.user = owner
        await vi.advanceTimersByTimeAsync(RetryDelays[0]!)
        expect(state.get().visible).toBe(true)
    })

    it('abrir as configurações não espera a próxima tentativa', async () => {
        const { team, state, report, watcher } = setup()
        team.add(owner.id)
        report.mockRejectedValueOnce(new Error('sem rede'))
        watcher.connected()
        await settle()
        expect(state.get().visible).toBe(false)
        watcher.opened()
        await settle()
        expect(state.get().visible).toBe(true)
    })
})
