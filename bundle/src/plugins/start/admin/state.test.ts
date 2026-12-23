import { describe, expect, test } from 'vitest'
import { createAdminState } from './state'
import type { Session } from './api'

const owner: Session = {
    token: 't'.repeat(43),
    role: 'owner',
    userId: '1433132601270468768',
    username: 'dono',
}

function setup(saved: Record<string, Session> = {}) {
    const writes: Array<Record<string, Session>> = []
    const state = createAdminState({
        sessions: { ...saved },
        save: sessions => void writes.push(sessions),
    })
    return { state, writes }
}

describe('createAdminState', () => {
    test('sem conta ou sem ser da equipe o menu fica escondido', () => {
        const { state } = setup()
        expect(state.get().visible).toBe(false)
        state.setUser('1433132601270468768')
        expect(state.get().visible).toBe(false)
        state.setStaff('1433132601270468768', true)
        expect(state.get().visible).toBe(true)
    })

    test('sessão guardada mostra o menu só para a conta dona dela', () => {
        const { state } = setup({ [owner.userId]: owner })
        state.setUser('222222222222222222')
        expect(state.get()).toMatchObject({ visible: false, session: null })
        state.setUser(owner.userId)
        expect(state.get()).toMatchObject({ visible: true, session: owner })
    })

    test('a resposta de staff de outra conta não vale para a atual', () => {
        const { state } = setup()
        state.setUser('222222222222222222')
        state.setStaff(owner.userId, true)
        expect(state.get().visible).toBe(false)
    })

    test('guardar e apagar a sessão salva no armazenamento', () => {
        const { state, writes } = setup()
        state.setUser(owner.userId)
        state.saveSession(owner)
        expect(writes.at(-1)).toEqual({ [owner.userId]: owner })
        expect(state.get().session).toEqual(owner)
        state.clearSession(owner.userId)
        expect(writes.at(-1)).toEqual({})
        expect(state.get().session).toBeNull()
    })

    test('deixar de ser da equipe apaga a sessão guardada', () => {
        const { state, writes } = setup({ [owner.userId]: owner })
        state.setUser(owner.userId)
        state.setStaff(owner.userId, false)
        expect(state.get()).toMatchObject({ visible: false, session: null })
        expect(writes.at(-1)).toEqual({})
    })

    test('avisa quem está ouvindo', () => {
        const { state } = setup()
        let calls = 0
        const stop = state.subscribe(() => calls++)
        state.setUser(owner.userId)
        state.setStaff(owner.userId, true)
        stop()
        state.setStaff(owner.userId, false)
        expect(calls).toBe(2)
    })
})

describe('equipe conhecida', () => {
    test('o menu aparece antes da resposta do servidor', () => {
        const state = createAdminState({
            sessions: {},
            staff: ['1'],
            save: () => {},
        })
        state.setUser('1')
        expect(state.get().visible).toBe(true)
        state.setUser('2')
        expect(state.get().visible).toBe(false)
    })

    test('guarda quem entra e tira quem sai da equipe', () => {
        const saved: string[][] = []
        const state = createAdminState({
            sessions: {},
            save: () => {},
            saveStaff: ids => saved.push(ids),
        })
        state.setUser('1')
        state.setStaff('1', true)
        state.setStaff('1', true)
        state.setStaff('1', false)
        expect(saved).toEqual([['1'], []])
        expect(state.get().visible).toBe(false)
    })
})
