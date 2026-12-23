import { describe, expect, test } from 'vitest'
import {
    isNewerVersion,
    noticeDue,
    parseLatest,
    SnoozeTime,
    updatesOf,
} from './versions'

describe('isNewerVersion', () => {
    test('compara número por número', () => {
        expect(isNewerVersion('1.0.10', '1.0.9')).toBe(true)
        expect(isNewerVersion('1.0.9', '1.0.9')).toBe(false)
        expect(isNewerVersion('1.0.8', '1.0.9')).toBe(false)
        expect(isNewerVersion('1.1', '1.0.9')).toBe(true)
    })

    test('ignora o canal do Discord', () => {
        expect(isNewerVersion('353.1 - Alpha', '352.6 - Alpha')).toBe(true)
        expect(isNewerVersion('352.6 - Stable', '352.6 - Alpha')).toBe(false)
    })

    test('versão de teste é anterior à versão final', () => {
        expect(isNewerVersion('1.0.9', '1.0.9-beta.1')).toBe(true)
        expect(isNewerVersion('1.0.9-beta.1', '1.0.9')).toBe(false)
        expect(isNewerVersion('1.0.9-beta.2', '1.0.9-beta.1')).toBe(false)
    })

    test('versão ilegível nunca é mais nova', () => {
        expect(isNewerVersion('', '1.0.0')).toBe(false)
        expect(isNewerVersion('abc', '1.0.0')).toBe(false)
        expect(isNewerVersion('1.0.1', 'abc')).toBe(false)
    })
})

describe('parseLatest', () => {
    test('lê a versão do KaosCord e do Discord', () =>
        expect(
            parseLatest('{"tag":"1.0.9","discord":"353.1 - Alpha"}'),
        ).toEqual({ tag: '1.0.9', discord: '353.1 - Alpha' }))

    test('aceita o formato antigo, só com a versão do KaosCord', () =>
        expect(parseLatest('{"tag":"1.0.8"}')).toEqual({ tag: '1.0.8' }))

    test('não oferece versões de teste', () =>
        expect(parseLatest('{"tag":"1.0.9-beta.1"}')).toBeNull())

    test('recusa resposta inválida', () => {
        expect(parseLatest('<html>')).toBeNull()
        expect(parseLatest('{"tag":"../x"}')).toBeNull()
        expect(parseLatest('{}')).toBeNull()
    })
})

describe('updatesOf', () => {
    const current = { kaoscord: '1.0.8', discord: '352.6 - Alpha' }

    test('lista o que mudou', () =>
        expect(
            updatesOf({ tag: '1.0.9', discord: '353.1 - Alpha' }, current),
        ).toEqual([
            { name: 'KaosCord', from: '1.0.8', to: '1.0.9' },
            { name: 'Discord', from: '352.6', to: '353.1' },
        ]))

    test('nada quando está tudo em dia', () =>
        expect(
            updatesOf({ tag: '1.0.8', discord: '352.6 - Alpha' }, current),
        ).toEqual([]))

    test('patch novo vem com o KaosCord novo', () =>
        expect(updatesOf({ tag: '1.0.9' }, current)).toEqual([
            { name: 'KaosCord', from: '1.0.8', to: '1.0.9' },
        ]))
})

describe('noticeDue', () => {
    const now = Date.parse('2026-12-20T12:00:00Z')

    test('avisa uma versão nova na hora', () =>
        expect(noticeDue(undefined, '1.0.9', now)).toBe(true))

    test('"Depois" adia a mesma versão por 24 horas', () => {
        const snooze = { version: '1.0.9', at: now - SnoozeTime + 60_000 }
        expect(noticeDue(snooze, '1.0.9', now)).toBe(false)
        expect(noticeDue(snooze, '1.0.9', now + 60_000)).toBe(true)
    })

    test('uma versão ainda mais nova avisa de novo', () =>
        expect(noticeDue({ version: '1.0.9', at: now }, '1.0.10', now)).toBe(
            true,
        ))
})
