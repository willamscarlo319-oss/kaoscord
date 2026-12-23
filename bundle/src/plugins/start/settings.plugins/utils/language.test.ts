import { describe, expect, test, vi } from 'vitest'
import { createLanguage, localize } from './language'

describe('localize', () => {
    const plugin = {
        name: 'Ler tudo',
        description: 'Marca tudo como lido',
        i18n: { en: { name: 'Read All', description: 'Marks all as read' } },
    }

    test('português usa o nome original', () => {
        expect(localize(plugin, 'pt')).toEqual({
            name: 'Ler tudo',
            description: 'Marca tudo como lido',
        })
    })

    test('inglês usa a tradução', () => {
        expect(localize(plugin, 'en')).toEqual({
            name: 'Read All',
            description: 'Marks all as read',
        })
    })

    test('sem tradução ou com campo vazio, volta para o original', () => {
        expect(localize({ name: 'A', description: 'B' }, 'en')).toEqual({
            name: 'A',
            description: 'B',
        })
        expect(
            localize(
                { name: 'A', description: 'B', i18n: { en: { name: ' ' } } },
                'en',
            ),
        ).toEqual({ name: 'A', description: 'B' })
    })
})

describe('createLanguage', () => {
    test('começa em português, troca, salva e avisa', () => {
        const save = vi.fn()
        const language = createLanguage(undefined, save)
        const listener = vi.fn()
        language.subscribe(listener)
        expect(language.get()).toBe('pt')
        language.set('en')
        expect(language.get()).toBe('en')
        expect(save).toHaveBeenCalledWith('en')
        expect(listener).toHaveBeenCalledTimes(1)
        language.set('en')
        expect(listener).toHaveBeenCalledTimes(1)
    })

    test('valor salvo desconhecido vira português', () => {
        expect(createLanguage('fr', () => {}).get()).toBe('pt')
        expect(createLanguage('en', () => {}).get()).toBe('en')
    })
})
