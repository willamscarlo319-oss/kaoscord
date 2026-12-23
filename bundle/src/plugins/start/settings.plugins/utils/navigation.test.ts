import { describe, expect, it } from 'vitest'
import { isInSettings, openSettingsRoute } from './navigation'

function fakeNavigation(top: string | null, ready = true) {
    const calls: unknown[][] = []
    const listeners = new Set<() => void>()
    const navigation = {
        ready,
        isReady: () => navigation.ready,
        navigate: (...args: unknown[]) => {
            calls.push(args)
        },
        getRootState: () =>
            top === null
                ? undefined
                : { index: 1, routes: [{ name: 'main' }, { name: top }] },
        addListener: (_: 'ready', listener: () => void) => {
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
        fireReady() {
            navigation.ready = true
            for (const listener of [...listeners]) listener()
        },
        listeners,
    }
    return { navigation, calls }
}

describe('openSettingsRoute', () => {
    it('fora das configurações abre as configurações já na tela do plugin', () => {
        const { navigation, calls } = fakeNavigation('main')
        openSettingsRoute(navigation, 'kaoscord.autoquest')
        expect(calls).toEqual([['settings', { screen: 'kaoscord.autoquest' }]])
    })

    it('sem estado conhecido também vai pelas configurações', () => {
        const { navigation, calls } = fakeNavigation(null)
        openSettingsRoute(navigation, 'x')
        expect(calls).toEqual([['settings', { screen: 'x' }]])
    })

    it('dentro das configurações vai direto para a tela', () => {
        const { navigation, calls } = fakeNavigation('settings')
        openSettingsRoute(navigation, 'x')
        expect(calls).toEqual([['x']])
    })

    it('espera a navegação ficar pronta e só abre uma vez', () => {
        const { navigation, calls } = fakeNavigation('main', false)
        openSettingsRoute(navigation, 'x')
        expect(calls).toEqual([])
        navigation.fireReady()
        navigation.fireReady()
        expect(calls).toEqual([['settings', { screen: 'x' }]])
        expect(navigation.listeners.size).toBe(0)
    })
})

describe('isInSettings', () => {
    it('sabe quando as configurações estão abertas por cima', () => {
        expect(isInSettings(fakeNavigation('settings').navigation)).toBe(true)
        expect(isInSettings(fakeNavigation('main').navigation)).toBe(false)
        expect(isInSettings(fakeNavigation(null).navigation)).toBe(false)
    })
})
