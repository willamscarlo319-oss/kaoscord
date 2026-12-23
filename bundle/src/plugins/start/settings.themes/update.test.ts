import { describe, expect, test, vi } from 'vitest'
import { updateWithRetries } from './update'

const unavailable = (id: string) => ({
    id,
    error: {
        code: 'RESOLVE_FAILED',
        message: `Plugin '${id}' is not available from any repository`,
        details: { type: 'unavailable', id },
    },
})

const ok = (ids: string[]) => ({ installed: ids, pending: [], errors: [] })

describe('updateWithRetries', () => {
    test('atualiza o repositório e tenta de novo quando o plugin ainda não está disponível', async () => {
        const update = vi
            .fn()
            .mockResolvedValueOnce({
                installed: [],
                pending: [],
                errors: [unavailable('a')],
            })
            .mockResolvedValueOnce(ok(['a']))
        const refresh = vi.fn().mockResolvedValue(undefined)
        const wait = vi.fn().mockResolvedValue(undefined)

        const result = await updateWithRetries(['a'], { update, refresh, wait })

        expect(result.errors).toEqual([])
        expect(result.installed).toEqual(['a'])
        expect(refresh).toHaveBeenCalledTimes(1)
        expect(update).toHaveBeenLastCalledWith(['a'])
    })

    test('não tenta de novo um erro definitivo', async () => {
        const fatal = {
            id: 'a',
            error: { code: 'INSTALL_VERIFY_FAILED', message: 'x' },
        }
        const update = vi
            .fn()
            .mockResolvedValue({ installed: [], pending: [], errors: [fatal] })
        const refresh = vi.fn()

        const result = await updateWithRetries(['a'], {
            update,
            refresh,
            wait: vi.fn(),
        })

        expect(result.errors).toEqual([fatal])
        expect(update).toHaveBeenCalledTimes(1)
        expect(refresh).not.toHaveBeenCalled()
    })

    test('desiste depois de cinco tentativas', async () => {
        const update = vi.fn().mockResolvedValue({
            installed: [],
            pending: [],
            errors: [unavailable('a')],
        })

        const result = await updateWithRetries(['a'], {
            update,
            refresh: vi.fn().mockResolvedValue(undefined),
            wait: vi.fn().mockResolvedValue(undefined),
        })

        expect(update).toHaveBeenCalledTimes(5)
        expect(result.errors).toHaveLength(1)
    })
})
