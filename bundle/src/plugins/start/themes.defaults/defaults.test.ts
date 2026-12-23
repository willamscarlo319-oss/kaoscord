import { describe, expect, it, vi } from 'vitest'
import { DefaultPacks, installDefaults } from './defaults'

function deps(options: {
    done?: boolean
    installed?: string[]
    fail?: boolean
}) {
    let done = options.done ?? false
    return {
        done: () => done,
        markDone: vi.fn(() => {
            done = true
        }),
        isInstalled: (id: string) => options.installed?.includes(id) ?? false,
        install: vi.fn(async (ids: string[]) => {
            if (options.fail) throw new Error('sem rede')
            return ids
        }),
    }
}

describe('installDefaults', () => {
    it('não faz nada depois da primeira vez', async () => {
        const d = deps({ done: true })
        expect(await installDefaults(d)).toBe('skipped')
        expect(d.install).not.toHaveBeenCalled()
    })

    it('marca como feito quando tudo já está instalado', async () => {
        const d = deps({ installed: [...DefaultPacks] })
        expect(await installDefaults(d)).toBe('skipped')
        expect(d.install).not.toHaveBeenCalled()
        expect(d.markDone).toHaveBeenCalled()
    })

    it('instala só o que falta e marca como feito', async () => {
        const d = deps({ installed: ['kaoscord.themes.colors'] })
        expect(await installDefaults(d)).toBe('installed')
        expect(d.install).toHaveBeenCalledWith(['kaoscord.themes.fonts'])
        expect(d.markDone).toHaveBeenCalled()
    })

    it('sem rede não marca como feito para tentar de novo', async () => {
        const d = deps({ fail: true })
        expect(await installDefaults(d)).toBe('failed')
        expect(d.markDone).not.toHaveBeenCalled()
    })
})
