import { describe, expect, test, vi } from 'vitest'
import { createBusyTracker } from './busy'

describe('createBusyTracker', () => {
    test('ignora um segundo toque enquanto o primeiro não termina', async () => {
        const busy = createBusyTracker()
        let finish!: () => void
        const work = vi.fn(
            () =>
                new Promise<void>(resolve => {
                    finish = resolve
                }),
        )

        const first = busy.run('a', work)
        const second = busy.run('a', work)
        expect(busy.isBusy('a')).toBe(true)
        finish()
        await Promise.all([first, second])

        expect(work).toHaveBeenCalledTimes(1)
        expect(busy.isBusy('a')).toBe(false)
    })

    test('plugins diferentes não se bloqueiam e erros liberam o plugin', async () => {
        const busy = createBusyTracker()
        const changes = vi.fn()
        busy.subscribe(changes)

        await expect(
            busy.run('a', async () => {
                expect(busy.isBusy('b')).toBe(false)
                throw new Error('boom')
            }),
        ).rejects.toThrow('boom')

        expect(busy.isBusy('a')).toBe(false)
        expect(changes).toHaveBeenCalledTimes(2)
    })
})
