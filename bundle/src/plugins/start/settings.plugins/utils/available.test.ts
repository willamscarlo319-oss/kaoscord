import { describe, expect, it } from 'vitest'
import { availablePlugins } from './available'
import type { RepoPluginListing } from '@kaoscord/plugins/_/repositories'

function listing(id: string, size = 1000): RepoPluginListing {
    return {
        id,
        name: `Nome ${id}`,
        description: `Descrição ${id}`,
        author: 'KaosCord',
        icon: null,
        channels: { latest: '1.0.0' },
        order: ['1.0.0'],
        versions: {
            '1.0.0': {
                url: null,
                sha256: null,
                size,
                dependencies: {
                    'kaoscord.api.themes': { version: '*', optional: false },
                },
            },
        },
    }
}

describe('availablePlugins', () => {
    it('lista só o que combina e ainda não está instalado, sem repetir', () => {
        const result = availablePlugins(
            [
                [
                    listing('kaoscord.emojis.twemoji', 5000),
                    listing('kaoscord.emojis.noto'),
                ],
                [
                    listing('kaoscord.emojis.twemoji'),
                    listing('kaoscord.icons.lucide'),
                ],
            ],
            id => id === 'kaoscord.emojis.noto',
            plugin => plugin.id.startsWith('kaoscord.emojis.'),
        )
        expect(result).toEqual([
            {
                id: 'kaoscord.emojis.twemoji',
                name: 'Nome kaoscord.emojis.twemoji',
                description: 'Descrição kaoscord.emojis.twemoji',
                size: 5000,
            },
        ])
    })

    it('passa as dependências da versão mais nova para o filtro', () => {
        const seen: string[][] = []
        availablePlugins(
            [[listing('a')]],
            () => false,
            plugin => {
                seen.push(Object.keys(plugin.dependencies))
                return true
            },
        )
        expect(seen).toEqual([['kaoscord.api.themes']])
    })
})
