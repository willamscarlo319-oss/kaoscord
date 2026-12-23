import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createRetry, RetryDelays } from './retry'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it('tenta de novo até conseguir, esperando cada vez mais', async () => {
    let failures = 2
    const work = vi.fn(async () => {
        if (failures-- > 0) throw new Error('sem rede')
    })
    createRetry(work).start()
    await vi.advanceTimersByTimeAsync(0)
    expect(work).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(RetryDelays[0]!)
    expect(work).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(RetryDelays[1]!)
    expect(work).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000)
    expect(work).toHaveBeenCalledTimes(3)
})

it('parar cancela a próxima tentativa', async () => {
    const work = vi.fn(async () => {
        throw new Error('sem rede')
    })
    const retry = createRetry(work)
    retry.start()
    await vi.advanceTimersByTimeAsync(0)
    retry.stop()
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000)
    expect(work).toHaveBeenCalledTimes(1)
})

it('começar de novo não duplica as tentativas', async () => {
    const work = vi.fn(async () => {
        throw new Error('sem rede')
    })
    const retry = createRetry(work)
    retry.start()
    await vi.advanceTimersByTimeAsync(0)
    retry.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(work).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(RetryDelays[0]!)
    expect(work).toHaveBeenCalledTimes(3)
})
