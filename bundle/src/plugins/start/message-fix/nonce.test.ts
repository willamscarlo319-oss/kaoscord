import { describe, expect, test } from 'vitest'
import { createNonce, withNonce, withNonceArgs } from './nonce'

describe('nonce', () => {
    test('snowflake do epoch do Discord', () =>
        expect(createNonce(1420070400000 + 1)).toBe((1n << 22n).toString()))
    test('cria options quando undefined', () =>
        expect(withNonce(undefined, 1420070400001)).toEqual({
            nonce: '4194304',
        }))
    test('mantém nonce existente', () =>
        expect(withNonce({ nonce: 'abc' }, 1420070400001).nonce).toBe('abc'))
    test('não muta o original', () => {
        const o: { nonce?: string } = {}
        withNonce(o, 1420070400001)
        expect(o).toEqual({})
    })
})

describe('withNonceArgs', () => {
    test('preserva argumentos além do 4º', () => {
        const extra = { x: 1 }
        expect(
            withNonceArgs(['c', 'm', false, {}, extra], 1420070400001),
        ).toEqual(['c', 'm', false, { nonce: '4194304' }, extra])
    })
    test('completa quando há menos de 4 argumentos', () =>
        expect(withNonceArgs(['c', 'm'], 1420070400001)).toEqual([
            'c',
            'm',
            undefined,
            { nonce: '4194304' },
        ]))
    test('não muta o array original', () => {
        const args = ['c', 'm', false, { nonce: 'a' }]
        withNonceArgs(args, 1420070400001)
        expect(args).toEqual(['c', 'm', false, { nonce: 'a' }])
    })
})
