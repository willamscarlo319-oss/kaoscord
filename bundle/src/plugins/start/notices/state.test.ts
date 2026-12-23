import { describe, expect, test, vi } from 'vitest'
import { createNoticesState } from './state'
import type { Notice } from './notices'
import type { StoredNotices } from './state'

const notice = (id: number): Notice => ({
    id,
    title: null,
    body: `aviso ${id}`,
    link: null,
    kind: 'notice',
    createdAt: id * 1000,
})

const stored = (extra: Partial<StoredNotices> = {}): StoredNotices => ({
    notices: [],
    lastReadId: 0,
    hiddenUpTo: 0,
    seeded: false,
    ...extra,
})

describe('createNoticesState', () => {
    test('começa com o que estava salvo', () => {
        const state = createNoticesState(
            stored({ notices: [notice(1), notice(2)], lastReadId: 1 }),
            vi.fn(),
        )
        expect(state.get()).toMatchObject({ unread: 1, visible: true })
    })

    test('primeira carga não conta como novidade', () => {
        const save = vi.fn()
        const state = createNoticesState(stored(), save)
        expect(state.replace([notice(1), notice(2)])).toEqual([])
        expect(state.get().unread).toBe(2)
        expect(save).toHaveBeenLastCalledWith(
            stored({ notices: [notice(1), notice(2)], seeded: true }),
        )
    })

    test('avisos novos depois da primeira carga voltam na lista', () => {
        const state = createNoticesState(
            stored({ notices: [notice(1)], seeded: true }),
            vi.fn(),
        )
        expect(state.replace([notice(1), notice(2)]).map(n => n.id)).toEqual([
            2,
        ])
    })

    test('aviso apagado some', () => {
        const state = createNoticesState(
            stored({ notices: [notice(1), notice(2)], seeded: true }),
            vi.fn(),
        )
        state.replace([notice(2)])
        expect(state.get().notices.map(n => n.id)).toEqual([2])
    })

    test('marcar como lido zera o contador', () => {
        const save = vi.fn()
        const state = createNoticesState(
            stored({ notices: [notice(1), notice(3)], seeded: true }),
            save,
        )
        state.markRead()
        expect(state.get().unread).toBe(0)
        expect(state.get().lastReadId).toBe(3)
        expect(save).toHaveBeenCalledTimes(1)
        state.markRead()
        expect(save).toHaveBeenCalledTimes(1)
    })

    test('fechar esconde até chegar aviso novo', () => {
        const state = createNoticesState(
            stored({ notices: [notice(1)], seeded: true }),
            vi.fn(),
        )
        state.hide()
        expect(state.get().visible).toBe(false)
        state.replace([notice(1), notice(2)])
        expect(state.get().visible).toBe(true)
    })

    test('sem avisos a conversa não aparece', () =>
        expect(createNoticesState(stored(), vi.fn()).get().visible).toBe(false))

    test('avisa quem está ouvindo', () => {
        const state = createNoticesState(stored(), vi.fn())
        const listener = vi.fn()
        const stop = state.subscribe(listener)
        state.replace([notice(1)])
        expect(listener).toHaveBeenCalledTimes(1)
        stop()
        state.markRead()
        expect(listener).toHaveBeenCalledTimes(1)
    })

    test('lista igual não avisa ninguém', () => {
        const state = createNoticesState(
            stored({ notices: [notice(1)], seeded: true }),
            vi.fn(),
        )
        const listener = vi.fn()
        state.subscribe(listener)
        const before = state.get()
        state.replace([notice(1)])
        expect(listener).not.toHaveBeenCalled()
        expect(state.get()).toBe(before)
    })
})
