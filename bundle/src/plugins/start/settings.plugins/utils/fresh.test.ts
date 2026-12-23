import { describe, expect, test, vi } from 'vitest'
import { createFreshTracker } from './fresh'

describe('createFreshTracker', () => {
    test('na primeira vez nada é novo e tudo fica salvo', () => {
        const save = vi.fn()
        const fresh = createFreshTracker(undefined, save)
        expect([...fresh.mark(['a', 'b'])]).toEqual([])
        expect(save).toHaveBeenCalledWith(['a', 'b'])
    })

    test('depois, só o que não tinha aparecido é novo, e continua novo nesta sessão', () => {
        const save = vi.fn()
        const fresh = createFreshTracker(['a'], save)
        expect([...fresh.mark(['a', 'b'])]).toEqual(['b'])
        expect(save).toHaveBeenLastCalledWith(['a', 'b'])
        expect([...fresh.mark(['a', 'b', 'c'])]).toEqual(['b', 'c'])
    })

    test('não salva de novo quando nada mudou', () => {
        const save = vi.fn()
        const fresh = createFreshTracker(['a'], save)
        fresh.mark(['a'])
        expect(save).not.toHaveBeenCalled()
    })
})
