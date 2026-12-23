import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createReloadPrompt, ReloadPromptDelay } from './reload-prompt'

let pending: string[] = []
const show = vi.fn()
const create = () => createReloadPrompt({ pending: () => pending, show })

beforeEach(() => {
    vi.useFakeTimers()
    pending = []
    show.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('createReloadPrompt', () => {
    it('junta vários pedidos seguidos em um aviso só', () => {
        const prompt = create()
        for (const id of ['a', 'b', 'c']) {
            pending.push(id)
            prompt.request()
            vi.advanceTimersByTime(ReloadPromptDelay / 2)
        }
        vi.advanceTimersByTime(ReloadPromptDelay)
        expect(show).toHaveBeenCalledTimes(1)
        expect(show).toHaveBeenCalledWith(['a', 'b', 'c'])
    })

    it('não repete o aviso nesta sessão, nem com outro plugin', () => {
        const prompt = create()
        pending = ['a']
        prompt.request()
        vi.advanceTimersByTime(ReloadPromptDelay)
        pending = ['a', 'b']
        prompt.request()
        vi.advanceTimersByTime(ReloadPromptDelay)
        expect(show).toHaveBeenCalledTimes(1)
    })

    it('espera a instalação terminar', async () => {
        const prompt = create()
        let finish = () => {}
        const work = prompt.hold(
            () =>
                new Promise<void>(resolve => {
                    finish = resolve
                }),
        )
        pending = ['a']
        prompt.request()
        vi.advanceTimersByTime(60_000)
        expect(show).not.toHaveBeenCalled()
        pending = ['a', 'b']
        finish()
        await work
        vi.advanceTimersByTime(ReloadPromptDelay)
        expect(show).toHaveBeenCalledTimes(1)
        expect(show).toHaveBeenCalledWith(['a', 'b'])
    })

    it('instalação com erro também libera o aviso', async () => {
        const prompt = create()
        pending = ['a']
        await expect(
            prompt.hold(async () => {
                prompt.request()
                throw new Error('falhou')
            }),
        ).rejects.toThrow('falhou')
        vi.advanceTimersByTime(ReloadPromptDelay)
        expect(show).toHaveBeenCalledTimes(1)
    })

    it('sem nada pendente não mostra nada', () => {
        const prompt = create()
        prompt.request()
        vi.advanceTimersByTime(ReloadPromptDelay)
        expect(show).not.toHaveBeenCalled()
        pending = ['a']
        prompt.request()
        vi.advanceTimersByTime(ReloadPromptDelay)
        expect(show).toHaveBeenCalledTimes(1)
    })
})
