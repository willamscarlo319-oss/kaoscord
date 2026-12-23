import { describe, expect, test, vi } from 'vitest'
import { createBadgeRegistry, parseBadgeList } from './registry'

const fallback = 7
const team = {
    label: 'Equipe do KaosCord',
    description: 'Equipe.',
    icon: 1,
    bnw: true,
    showDialog: true,
}
const owner = '1433132601270468768'
const fan = '333333333333333333'

const remote = {
    badges: [
        {
            id: 'apoiador',
            label: 'Apoiador',
            description: 'Ajudou o KaosCord.',
            icon: 'https://cdn.discordapp.com/emojis/1.png',
            link: 'https://github.com/KaosCord',
        },
        {
            id: 'premium',
            label: 'Premium',
            description: 'Tem Premium.',
            icon: null,
            link: null,
        },
    ],
    users: { [fan]: ['apoiador', 'premium'], [owner]: ['premium'] },
}

const local = () =>
    createBadgeRegistry({
        badges: { kaoscord_team: team },
        users: { [owner]: ['kaoscord_team'] },
        fallbackIcon: fallback,
    })

describe('parseBadgeList', () => {
    test('aceita a resposta da API', () => {
        expect(parseBadgeList(remote)).toEqual(remote)
    })

    test('descarta badges e usuários inválidos', () => {
        const parsed = parseBadgeList({
            badges: [
                remote.badges[0],
                { id: 'semnome', description: 'x' },
                {
                    ...remote.badges[1],
                    id: 'inseguro',
                    icon: 'http://a.com/x.png',
                },
                {
                    ...remote.badges[1],
                    id: 'link',
                    link: 'javascript:alert(1)',
                },
                'lixo',
            ],
            users: { [fan]: ['apoiador', 'naoexiste', 5], abc: ['apoiador'] },
        })
        expect(parsed?.badges.map(b => b.id)).toEqual(['apoiador'])
        expect(parsed?.users).toEqual({ [fan]: ['apoiador'] })
    })

    test('recusa o que não é uma lista de badges', () => {
        expect(parseBadgeList(null)).toBeNull()
        expect(parseBadgeList({ badges: 'x', users: {} })).toBeNull()
    })
})

describe('createBadgeRegistry', () => {
    test('sem a API, só as badges do app', () => {
        const registry = local()
        expect(registry.of(owner).map(entry => entry.id)).toEqual([
            'kaoscord_team',
        ])
        expect(registry.has(fan)).toBe(false)
    })

    test('junta as badges da API depois das do app', () => {
        const registry = local()
        registry.update(remote)
        expect(registry.of(owner).map(entry => entry.id)).toEqual([
            'kaoscord_team',
            'premium',
        ])
        expect(registry.of(fan).map(entry => entry.id)).toEqual([
            'apoiador',
            'premium',
        ])
        expect(registry.has(fan)).toBe(true)
    })

    test('badge da API usa o ícone do link e mostra a janela', () => {
        const registry = local()
        registry.update(remote)
        expect(registry.get('apoiador')).toEqual({
            label: 'Apoiador',
            description: 'Ajudou o KaosCord.',
            icon: { uri: 'https://cdn.discordapp.com/emojis/1.png' },
            link: 'https://github.com/KaosCord',
            showDialog: true,
        })
    })

    test('badge da API sem ícone usa o ícone do KaosCord em preto e branco', () => {
        const registry = local()
        registry.update(remote)
        expect(registry.get('premium')).toMatchObject({
            icon: fallback,
            bnw: true,
        })
    })

    test('a API não substitui uma badge do app com o mesmo ID', () => {
        const registry = local()
        registry.update({
            badges: [
                { ...remote.badges[1], id: 'kaoscord_team', label: 'Falsa' },
            ],
            users: { [owner]: ['kaoscord_team'], [fan]: ['kaoscord_team'] },
        })
        expect(registry.get('kaoscord_team')?.label).toBe('Equipe do KaosCord')
        expect(registry.of(owner).map(entry => entry.id)).toEqual([
            'kaoscord_team',
        ])
        expect(registry.has(fan)).toBe(false)
    })

    test('avisa quem acompanha quando a lista muda', () => {
        const registry = local()
        const listener = vi.fn()
        const stop = registry.subscribe(listener)
        registry.update(remote)
        stop()
        registry.update(remote)
        expect(listener).toHaveBeenCalledTimes(1)
    })

    test('ignora uma atualização inválida', () => {
        const registry = local()
        registry.update(remote)
        registry.update('quebrado')
        expect(registry.has(fan)).toBe(true)
    })
})
