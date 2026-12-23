import { describe, expect, test } from 'vitest'
import { KaosCordChannelId, KaosCordUserId } from './constants'
import { planRequest, targetsFakeIds } from './guard'

const channel = KaosCordChannelId
const user = KaosCordUserId

describe('targetsFakeIds', () => {
    test('acha o id no caminho', () => {
        expect(targetsFakeIds(`/channels/${channel}/messages`)).toBe(true)
        expect(targetsFakeIds(`/users/${user}/profile?x=1`)).toBe(true)
        expect(
            targetsFakeIds(`https://discord.com/api/v9/channels/${channel}`),
        ).toBe(true)
    })

    test('não confunde com pedaço de outro id', () => {
        expect(targetsFakeIds(`/channels/9${channel}/messages`)).toBe(false)
        expect(targetsFakeIds('/channels/123/messages')).toBe(false)
    })
})

describe('planRequest', () => {
    test('pedidos normais passam', () => {
        expect(planRequest('get', '/users/@me')).toEqual({ action: 'pass' })
        expect(planRequest('post', { url: '/channels/1/messages' })).toEqual({
            action: 'pass',
        })
        expect(planRequest('get', undefined)).toEqual({ action: 'pass' })
    })

    test('ack e digitando respondem sem rede', () => {
        for (const url of [
            `/channels/${channel}/messages/1/ack`,
            `/channels/${channel}/typing`,
        ])
            expect(planRequest('post', { url })).toMatchObject({
                action: 'resolve',
                response: { ok: true },
            })
    })

    test('fechar a conversa responde e avisa', () =>
        expect(
            planRequest('del', { url: `/channels/${channel}` }),
        ).toMatchObject({ action: 'resolve', closed: true }))

    test('o resto com os ids falsos falha como 404', () => {
        expect(planRequest('get', `/users/${user}/profile`)).toMatchObject({
            action: 'reject',
            response: { ok: false, status: 404 },
        })
        expect(
            planRequest('post', { url: `/channels/${channel}/messages` }),
        ).toMatchObject({ action: 'reject' })
    })

    test('tira o canal falso do ack em lote', () => {
        const options = {
            url: '/read-states/ack-bulk',
            body: {
                read_states: [
                    { channel_id: channel, message_id: '1' },
                    { channel_id: '55', message_id: '2' },
                ],
            },
        }
        expect(planRequest('post', options)).toEqual({
            action: 'replace',
            options: {
                ...options,
                body: { read_states: [{ channel_id: '55', message_id: '2' }] },
            },
        })
    })

    test('ack em lote só do canal falso nem sai', () =>
        expect(
            planRequest('post', {
                url: '/read-states/ack-bulk',
                body: { read_states: [{ channel_id: channel }] },
            }),
        ).toMatchObject({ action: 'resolve', response: { ok: true } }))

    test('tira o canal falso das prévias', () => {
        expect(
            planRequest('post', {
                url: '/users/@me/channels/messages-preview',
                body: { channel_ids: ['1', channel] },
            }),
        ).toEqual({
            action: 'replace',
            options: {
                url: '/users/@me/channels/messages-preview',
                body: { channel_ids: ['1'] },
            },
        })
        expect(
            planRequest('post', {
                url: '/users/@me/channels/messages-preview',
                body: { channel_ids: [channel] },
            }),
        ).toMatchObject({ action: 'resolve', response: { body: [] } })
    })
})
