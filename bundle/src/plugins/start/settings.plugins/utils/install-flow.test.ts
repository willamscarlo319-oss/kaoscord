import { describe, expect, it } from 'vitest'
import { installAndStart } from './install-flow'
import type { InstallDeps } from './install-flow'

interface Fake {
    id: string
    enabled: boolean
}

function fakeDeps(overrides: Partial<InstallDeps<Fake>> = {}) {
    const installed = new Map<string, Fake>()
    const log: string[] = []
    const deps: InstallDeps<Fake> = {
        get: id => installed.get(id),
        plan: async id => id,
        install: async plan => {
            log.push(`install ${plan}`)
            installed.set(plan as string, {
                id: plan as string,
                enabled: false,
            })
        },
        refresh: async () => {
            log.push('refresh')
        },
        isRetryable: () => true,
        resync: async () => {},
        waitFor: async id => {
            const plugin = installed.get(id)
            if (!plugin) throw new Error(`sem ${id}`)
            return plugin
        },
        isEnabled: plugin => plugin.enabled,
        enable: async plugin => {
            plugin.enabled = true
        },
        start: async plugin => {
            log.push(`start ${plugin.id}`)
        },
        ...overrides,
    }
    return { deps, installed, log }
}

describe('installAndStart', () => {
    it('instala, liga e inicia cada plugin', async () => {
        const { deps, installed, log } = fakeDeps()
        await installAndStart(['a', 'b'], deps)
        expect(log).toEqual(['install a', 'install b', 'start a', 'start b'])
        expect(installed.get('a')!.enabled).toBe(true)
        expect(installed.get('b')!.enabled).toBe(true)
    })

    it('liga um plugin já instalado mas desligado', async () => {
        const { deps, installed, log } = fakeDeps()
        installed.set('a', { id: 'a', enabled: false })
        await installAndStart(['a'], deps)
        expect(log).toEqual(['start a'])
        expect(installed.get('a')!.enabled).toBe(true)
    })

    it('atualiza a lista de pacotes e tenta de novo quando o plugin não está nela', async () => {
        let refreshed = false
        const { deps, log } = fakeDeps({
            plan: async id => {
                if (!refreshed) throw new Error('indisponível')
                return id
            },
            refresh: async () => {
                refreshed = true
                log.push('refresh')
            },
        })
        await installAndStart(['a'], deps)
        expect(log).toEqual(['refresh', 'install a', 'start a'])
    })

    it('falha de um plugin não impede os outros e o erro sobe no fim', async () => {
        const { deps, installed } = fakeDeps({
            start: async plugin => {
                if (plugin.id === 'a') throw new Error('quebrou')
            },
        })
        await expect(installAndStart(['a', 'b'], deps)).rejects.toThrow(
            'quebrou',
        )
        expect(installed.get('b')!.enabled).toBe(true)
    })

    it('download falhando não instala nada daquele plugin e segue com os outros', async () => {
        const { deps, installed } = fakeDeps({
            isRetryable: () => false,
            plan: async id => {
                if (id === 'a') throw new Error('sem rede')
                return id
            },
        })
        await expect(installAndStart(['a', 'b'], deps)).rejects.toThrow(
            'sem rede',
        )
        expect(installed.has('a')).toBe(false)
        expect(installed.get('b')!.enabled).toBe(true)
    })
})
