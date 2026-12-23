import { describe, expect, it } from 'vitest'
import { KaosCordChannelId } from './constants'
import { snowflakeAt } from './ids'
import { repairVersions, withoutFakeReadStates } from './versions'

const real = {
    read_state_version: 48213,
    highest_last_message_id: '1452400000000000123',
    private_channels_version: '1452399999999999999',
    user_settings_version: 90,
}

describe('repairVersions', () => {
    it('não mexe em versões normais', () => {
        expect(repairVersions(real)).toBe(real)
        expect(repairVersions({})).toEqual({})
        expect(repairVersions(undefined)).toBeUndefined()
    })

    it('descarta as versões de leitura quando a hora foi gravada como versão', () => {
        expect(
            repairVersions({ ...real, read_state_version: 1_797_878_966_366 }),
        ).toEqual({ user_settings_version: 90 })
    })

    it('descarta as versões quando a última mensagem é um aviso do KaosCord', () => {
        const notice = snowflakeAt(1_797_878_966_366, 1)
        expect(
            repairVersions({ ...real, highest_last_message_id: notice }),
        ).toEqual({ user_settings_version: 90 })
        expect(
            repairVersions({ ...real, private_channels_version: notice }),
        ).toEqual({ user_settings_version: 90 })
    })

    it('valor que não é número não quebra', () =>
        expect(repairVersions({ highest_last_message_id: 'abc' })).toEqual({
            highest_last_message_id: 'abc',
        }))
})

describe('withoutFakeReadStates', () => {
    it('tira só a conversa do KaosCord', () => {
        const other = { channelId: '1' }
        expect(
            withoutFakeReadStates([other, { channelId: KaosCordChannelId }]),
        ).toEqual([other])
        expect(withoutFakeReadStates(undefined)).toBeUndefined()
    })
})
