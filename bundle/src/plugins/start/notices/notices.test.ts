import { describe, expect, test, vi } from 'vitest'
import {
    collectNotices,
    freshNotices,
    latestId,
    mergeNotices,
    parseNotices,
    unreadCount,
} from './notices'
import type { Notice } from './notices'

const notice = (id: number, createdAt = id * 1000): Notice => ({
    id,
    title: null,
    body: `aviso ${id}`,
    link: null,
    kind: 'notice',
    createdAt,
})

describe('parseNotices', () => {
    test('lê a resposta do servidor', () => {
        const raw = {
            notices: [
                {
                    id: 1,
                    title: 'Oi',
                    body: 'Texto',
                    link: 'https://kaoscord.app',
                    kind: 'update',
                    createdAt: 10,
                },
            ],
        }
        expect(parseNotices(raw)).toEqual(raw.notices)
    })

    test('ignora itens quebrados', () => {
        const raw = {
            notices: [
                notice(1),
                { id: 'x', body: 'a', kind: 'notice', createdAt: 1 },
                { id: 2, body: 5, kind: 'notice', createdAt: 1 },
                { id: 3, body: 'a', kind: 'outro', createdAt: 1 },
                { id: 4, body: 'a', kind: 'notice' },
                null,
            ],
        }
        expect(parseNotices(raw)).toEqual([notice(1)])
    })

    test('campos opcionais viram null', () =>
        expect(
            parseNotices({
                notices: [{ id: 1, body: 'a', kind: 'notice', createdAt: 1 }],
            }),
        ).toEqual([
            {
                id: 1,
                title: null,
                body: 'a',
                link: null,
                kind: 'notice',
                createdAt: 1,
            },
        ]))

    test('resposta inválida dá erro', () => {
        expect(() => parseNotices(null)).toThrow()
        expect(() => parseNotices({ notices: 'x' })).toThrow()
    })
})

describe('mergeNotices', () => {
    test('junta sem repetir e ordena do mais antigo', () => {
        const merged = mergeNotices(
            [notice(2), notice(1)],
            [notice(3), { ...notice(2), body: 'novo' }],
        )
        expect(merged.map(n => n.id)).toEqual([1, 2, 3])
        expect(merged[1]!.body).toBe('novo')
    })

    test('empate de horário usa o id', () =>
        expect(
            mergeNotices([], [notice(5, 100), notice(4, 100)]).map(n => n.id),
        ).toEqual([4, 5]))
})

describe('leitura', () => {
    const list = [notice(1), notice(2), notice(5)]

    test('último id', () => {
        expect(latestId(list)).toBe(5)
        expect(latestId([])).toBe(0)
    })

    test('conta não lidos', () => {
        expect(unreadCount(list, 0)).toBe(3)
        expect(unreadCount(list, 2)).toBe(1)
        expect(unreadCount(list, 5)).toBe(0)
    })

    test('avisos novos desde a última lista', () => {
        expect(freshNotices(list, [...list, notice(6)]).map(n => n.id)).toEqual(
            [6],
        )
        expect(freshNotices(list, list)).toEqual([])
        expect(freshNotices(list, [notice(1)])).toEqual([])
    })
})

describe('collectNotices', () => {
    test('busca páginas até acabar', async () => {
        const pages: Record<string, Notice[]> = {
            none: [notice(1), notice(2)],
            '2': [notice(3), notice(4)],
            '4': [notice(5)],
        }
        const fetchPage = vi.fn(
            async (after?: number) => pages[after ?? 'none']!,
        )
        const all = await collectNotices(fetchPage, 2, 10)
        expect(all.map(n => n.id)).toEqual([1, 2, 3, 4, 5])
        expect(fetchPage.mock.calls).toEqual([[undefined], [2], [4]])
    })

    test('respeita o limite de páginas', async () => {
        let next = 0
        const fetchPage = vi.fn(async () => [notice(++next)])
        const all = await collectNotices(fetchPage, 1, 3)
        expect(all).toHaveLength(3)
        expect(fetchPage).toHaveBeenCalledTimes(3)
    })

    test('para se a página não avança', async () => {
        const fetchPage = vi.fn(async () => [notice(1)])
        await collectNotices(fetchPage, 1, 10)
        expect(fetchPage).toHaveBeenCalledTimes(2)
    })
})
