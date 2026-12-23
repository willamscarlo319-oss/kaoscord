import { describe, expect, test } from 'vitest'
import { belongsOnPage, claimPlugins, matchInfoOfManifest } from './claims'
import type { PluginManifest } from '@kaoscord/plugins/types'
import type { PluginMatchInfo } from './api'

const info = (id: string, library = false): PluginMatchInfo => ({
    id,
    name: id,
    description: '',
    author: '',
    dependencies: {},
    library,
})

describe('belongsOnPage', () => {
    test('a lista de plugins não mostra bibliotecas', () => {
        expect(belongsOnPage(info('a.plugin'))).toBe(true)
        expect(belongsOnPage(info('a.lib', true))).toBe(false)
    })

    test('o filtro de bibliotecas mostra as bibliotecas', () => {
        expect(belongsOnPage(info('a.lib', true), undefined, true)).toBe(true)
    })

    test('biblioteca com erro ou esperando recarregar aparece na lista', () => {
        expect(belongsOnPage(info('a.lib', true), undefined, false, true)).toBe(
            true,
        )
    })

    test('pacotes de tema ficam só na tela de Temas', () => {
        const pack = {
            ...info('a.icons'),
            dependencies: { 'kaoscord.api.themes': { optional: false } },
        }
        expect(belongsOnPage(pack)).toBe(false)
        expect(belongsOnPage(info('kaoscord.api.themes'))).toBe(false)
        expect(belongsOnPage(pack, undefined, true)).toBe(true)
        expect(belongsOnPage(pack, p => p.id === 'a.icons')).toBe(true)
    })

    test('quem usa a API de temas só se quiser continua na lista', () =>
        expect(
            belongsOnPage({
                ...info('a.plugin'),
                dependencies: { 'kaoscord.api.themes': { optional: true } },
            }),
        ).toBe(true))

    test('uma página própria ainda pode reunir bibliotecas', () => {
        expect(belongsOnPage(info('a.lib', true), p => p.id === 'a.lib')).toBe(
            true,
        )
    })

    test('o que outra página reúne continua fora da lista', () => {
        const unclaim = claimPlugins(p => p.id === 'a.theme')
        expect(belongsOnPage(info('a.theme'), undefined, true)).toBe(false)
        unclaim()
    })

    test('o manifesto diz se é biblioteca', () => {
        const manifest = {
            id: 'a.lib',
            name: 'A',
            description: '',
            author: '',
            library: true,
        } as PluginManifest
        expect(matchInfoOfManifest(manifest).library).toBe(true)
        expect(
            matchInfoOfManifest({ ...manifest, library: undefined }).library,
        ).toBe(false)
    })
})
