import { describe, expect, it } from 'vitest'
import { createPinner } from './pin'
import type { SortedChannels } from './pin'

const row = (channelId: string) => ({ channelId })
const ids = (lists: SortedChannels) =>
    lists.map(list => list.map(entry => entry.channelId))

describe('createPinner', () => {
    it('põe a conversa em primeiro, antes das favoritas', () => {
        const pin = createPinner('hue')
        expect(
            ids(pin([[row('fav')], [row('a'), row('hue'), row('b')]])),
        ).toEqual([
            ['hue', 'fav'],
            ['a', 'b'],
        ])
    })

    it('não duplica quando a conversa já é favorita', () => {
        const pin = createPinner('hue')
        expect(ids(pin([[row('fav'), row('hue')], [row('a')]]))).toEqual([
            ['hue', 'fav'],
            ['a'],
        ])
    })

    it('devolve as mesmas listas quando nada mudou', () => {
        const pin = createPinner('hue')
        const favorites = [row('fav')]
        const channels = [row('hue')]
        const first = pin([favorites, channels])
        expect(pin([favorites, channels])).toBe(first)
        expect(pin([favorites, [...channels]])).not.toBe(first)
    })

    it('não mexe na lista sem a conversa', () => {
        const pin = createPinner('hue')
        const lists: SortedChannels = [[], [row('a')]]
        expect(pin(lists)).toBe(lists)
    })
})
