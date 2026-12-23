import { beforeEach, describe, expect, test, vi } from 'vitest'
import { needsReload, startOrWaitForReload } from './reload'

const run = vi.hoisted(() => vi.fn())

vi.mock('@kaoscord/discord/actions', () => ({ AlertActionCreators: {} }))
vi.mock('@kaoscord/plugins/_', () => ({
    getInternalPluginMeta: (plugin: any) => plugin,
    getPluginDependencies: (plugin: any) => plugin.dependencies ?? [],
    hasPluginStub: (plugin: any) => !!plugin.stub,
    isPluginFailed: (plugin: any) => !!plugin.failed,
    isPluginInternal: (plugin: any) => !!plugin.stub,
    isPluginPendingReload: (plugin: any) => !!plugin.pendingReload,
    isPluginPendingUpdate: (plugin: any) => !!plugin.pendingUpdate,
    pList: new Map(),
    runPluginLate: run,
}))

const plugin = (state: Record<string, unknown>) => state as any

beforeEach(() => {
    run.mockReset()
})

describe('needsReload', () => {
    test('plugin com falha nunca pede para recarregar', () => {
        expect(needsReload(plugin({ pendingReload: true }))).toBe(true)
        expect(needsReload(plugin({ pendingReload: true, failed: true }))).toBe(
            false,
        )
    })

    test('atualização comum espera a próxima abertura sem pedir', () => {
        expect(needsReload(plugin({ pendingUpdate: true }))).toBe(false)
        expect(needsReload(plugin({ pendingUpdate: true, stub: true }))).toBe(
            true,
        )
    })
})

describe('startOrWaitForReload', () => {
    test('provisório sem atualização inicia, para baixar de novo', async () => {
        await startOrWaitForReload(plugin({ stub: true }))
        expect(run).toHaveBeenCalledTimes(1)
    })

    test('não inicia enquanto a dependência espera recarregar', async () => {
        await startOrWaitForReload(
            plugin({ dependencies: [{ stub: true, pendingUpdate: true }] }),
        )
        expect(run).not.toHaveBeenCalled()
    })

    test('só esconde o erro quando falta recarregar', async () => {
        run.mockRejectedValue(new Error('quebrou'))
        await expect(startOrWaitForReload(plugin({}))).rejects.toThrow(
            'quebrou',
        )
        await expect(
            startOrWaitForReload(plugin({ pendingReload: true })),
        ).resolves.toBeUndefined()
    })
})
