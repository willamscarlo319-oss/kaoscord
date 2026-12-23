import { describe, expect, test } from 'vitest'
import { KaosCordChannelId, KaosCordUserId } from './constants'
import { DiscordEpoch, snowflakeAt, timestampOf } from './ids'

const DiscordLaunch = Date.UTC(2015, 4, 13)

describe('ids', () => {
    test('snowflake guarda o horário', () => {
        const ms = Date.UTC(2026, 11, 21, 12, 30)
        expect(timestampOf(snowflakeAt(ms, 7))).toBe(ms)
    })

    test('snowflakes seguem a ordem do horário e da sequência', () => {
        const ms = Date.UTC(2026, 0, 1)
        const a = BigInt(snowflakeAt(ms, 1))
        const b = BigInt(snowflakeAt(ms, 2))
        const c = BigInt(snowflakeAt(ms + 1, 0))
        expect(a < b && b < c).toBe(true)
    })

    test('horário antes da época do Discord vira zero', () =>
        expect(timestampOf(snowflakeAt(0, 0))).toBe(DiscordEpoch))

    test('ids falsos são de antes do Discord existir', () => {
        for (const id of [KaosCordUserId, KaosCordChannelId]) {
            expect(id).toMatch(/^\d{17,19}$/)
            expect(timestampOf(id)).toBeLessThan(DiscordLaunch)
        }
    })

    test('ids falsos são diferentes entre si', () =>
        expect(KaosCordUserId).not.toBe(KaosCordChannelId))

    test('ids falsos batem com o gerador', () => {
        const at = timestampOf(KaosCordUserId)
        expect(snowflakeAt(at, 1)).toBe(KaosCordUserId)
        expect(snowflakeAt(at, 2)).toBe(KaosCordChannelId)
    })
})
