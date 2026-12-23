import { describe, expect, test, vi } from 'vitest'
import { createRemountScheduler } from './remount'

describe('createRemountScheduler', () => {
    test('fora das configurações remonta na hora', () => {
        const remount = vi.fn()
        const scheduler = createRemountScheduler(remount)
        scheduler.request()
        expect(remount).toHaveBeenCalledTimes(1)
    })

    test('nas configurações espera sair e remonta uma vez só', () => {
        const remount = vi.fn()
        const scheduler = createRemountScheduler(remount)
        scheduler.setInSettings(true)
        scheduler.request()
        scheduler.request()
        expect(remount).not.toHaveBeenCalled()
        scheduler.setInSettings(false)
        expect(remount).toHaveBeenCalledTimes(1)
        scheduler.setInSettings(true)
        scheduler.setInSettings(false)
        expect(remount).toHaveBeenCalledTimes(1)
    })

    test('sair das configurações sem mudança não remonta', () => {
        const remount = vi.fn()
        const scheduler = createRemountScheduler(remount)
        scheduler.setInSettings(true)
        scheduler.setInSettings(false)
        expect(remount).not.toHaveBeenCalled()
    })

    test('erro ao remontar não trava os próximos pedidos', () => {
        const remount = vi
            .fn()
            .mockImplementationOnce(() => {
                throw new Error('falhou')
            })
            .mockImplementation(() => {})
        const scheduler = createRemountScheduler(remount)
        expect(() => scheduler.request()).not.toThrow()
        scheduler.request()
        expect(remount).toHaveBeenCalledTimes(2)
    })
})
