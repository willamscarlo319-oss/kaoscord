import { describe, expect, test, vi } from 'vitest'
import {
    buildPluginRows,
    createKnownSettings,
    QuickFilters,
    summarizePlugins,
} from './overview'

const entry = (id: string, enabled: boolean, failed = false) => ({
    id,
    enabled,
    failed,
})

describe('summarizePlugins', () => {
    test('conta instalados, ativos e com erro', () =>
        expect(
            summarizePlugins([
                entry('a', true),
                entry('b', false),
                entry('c', true, true),
            ]),
        ).toEqual({
            installed: 3,
            enabled: 2,
            failed: 1,
        }))
})

describe('QuickFilters', () => {
    test('cada filtro escolhe os plugins certos', () => {
        const plugins = [
            entry('on', true),
            entry('off', false),
            entry('bad', true, true),
        ]
        const pick = (key: keyof typeof QuickFilters) =>
            plugins.filter(p => QuickFilters[key].match(p)).map(p => p.id)

        expect(pick('all')).toEqual(['on', 'off', 'bad'])
        expect(pick('enabled')).toEqual(['on', 'bad'])
        expect(pick('disabled')).toEqual(['off'])
        expect(pick('failed')).toEqual(['bad'])
    })
})

describe('buildPluginRows', () => {
    const items = [entry('a', false), entry('b', true), entry('c', true)]

    test('separa ativos e desativados com a contagem', () =>
        expect(
            buildPluginRows(
                items,
                p => p.enabled,
                p => p.id,
                true,
            ),
        ).toEqual([
            { type: 'header', key: 'header:enabled', title: 'Ativos (2)' },
            { type: 'plugin', key: 'b', item: items[1] },
            { type: 'plugin', key: 'c', item: items[2] },
            {
                type: 'header',
                key: 'header:disabled',
                title: 'Desativados (1)',
            },
            { type: 'plugin', key: 'a', item: items[0] },
        ]))

    test('sem grupos mantém a ordem e esconde seção vazia', () => {
        expect(
            buildPluginRows(
                items,
                p => p.enabled,
                p => p.id,
                false,
            ).map(r => r.key),
        ).toEqual(['a', 'b', 'c'])
        expect(
            buildPluginRows(
                [items[1]!],
                p => p.enabled,
                p => p.id,
                true,
            ).map(r => r.key),
        ).toEqual(['header:enabled', 'b'])
    })
})

describe('createKnownSettings', () => {
    test('lembra quem tem configurações e só salva quando muda', () => {
        const save = vi.fn()
        const known = createKnownSettings(['a'], save)

        known.remember('a')
        known.remember('b')

        expect(known.has('a')).toBe(true)
        expect(known.has('b')).toBe(true)
        expect(known.has('c')).toBe(false)
        expect(save).toHaveBeenCalledTimes(1)
        expect(save).toHaveBeenCalledWith(['a', 'b'])
    })

    test('esquece plugins desinstalados', () => {
        const save = vi.fn()
        const known = createKnownSettings(['a', 'b'], save)
        known.forget('a')
        known.forget('z')
        expect(known.has('a')).toBe(false)
        expect(save).toHaveBeenCalledTimes(1)
        expect(save).toHaveBeenCalledWith(['b'])
    })
})
