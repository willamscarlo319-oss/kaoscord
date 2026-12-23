import { beforeEach, describe, expect, test, vi } from 'vitest'
import { logs } from './mocks/globals'

let reply: (payload: any) => unknown = () => ({ result: null })
const payloads: any[] = []
let callableModule: (() => Record<string, (...args: any[]) => void>) | undefined

Object.assign(globalThis, {
    nativeModuleProxy: {
        RNSVGRenderableModule: {
            getBBox: (_: number, payload: object) => {
                payloads.push(payload)
                return reply(payload)
            },
        },
        FileReaderModule: {
            readAsDataURL: async (payload: object) => {
                payloads.push(payload)
                return reply(payload)
            },
        },
    },
    RN$registerCallableModule: (_: string, provider: typeof callableModule) => {
        callableModule = provider
    },
})

const {
    callNativeMethod,
    callNativeMethodSync,
    getBridgeInfo,
    getNativeModule,
    registerJSMethod,
} = await import('../src/native')

beforeEach(() => {
    reply = () => ({ result: null })
    payloads.length = 0
    logs.length = 0
})

const returned = () =>
    payloads
        .filter(p => p.kaoscord.method === 'kaoscord.__callableReturn')
        .map(p => p.kaoscord.args[0])

describe('callNativeMethodSync', () => {
    test('sends the method and arguments, and unwraps the result', () => {
        reply = () => ({ result: 'ok' })

        expect(callNativeMethodSync('kaoscord.info', [])).toBe('ok')
        expect(payloads).toEqual([
            { kaoscord: { method: 'kaoscord.info', args: [] } },
        ])
    })

    test('throws native errors', () => {
        reply = () => ({ error: 'nope' })
        expect(() => callNativeMethodSync('kaoscord.info', [])).toThrow(
            'A chamada falhou: nope',
        )
    })

    test('throws when native returns neither', () => {
        reply = () => ({})
        expect(() => callNativeMethodSync('kaoscord.info', [])).toThrow(
            'hook nativo deve ter falhado',
        )
    })
})

describe('callNativeMethod', () => {
    test('resolves the result', async () => {
        reply = () => ({ result: 'ok' })
        await expect(callNativeMethod('kaoscord.info', [])).resolves.toBe('ok')
    })

    test('rejects native errors', async () => {
        reply = () => ({ error: 'nope' })
        await expect(callNativeMethod('kaoscord.info', [])).rejects.toThrow(
            'A chamada falhou: nope',
        )
    })
})

describe('getBridgeInfo', () => {
    test('returns null and logs on failure', () => {
        reply = () => ({ error: 'nope' })

        expect(getBridgeInfo()).toBeNull()
        expect(logs.join('\n')).toContain('Failed to get native bridge info')
    })
})

describe('getNativeModule', () => {
    test('throws for missing modules', () => {
        expect(() => getNativeModule('Missing')).toThrow(
            'Unable to access native module: Missing',
        )
    })
})

describe('registerJSMethod', () => {
    test('returns the result to native', () => {
        registerJSMethod('test.add', (a: number, b: number) => a + b)
        callableModule!()['test.add']!(1, 2)

        expect(returned()).toEqual([{ result: 3 }])
    })

    test('returns null for undefined results', () => {
        registerJSMethod('test.void', () => {})
        callableModule!()['test.void']!()

        expect(returned()).toEqual([{ result: null }])
    })

    test('returns thrown errors to native', () => {
        registerJSMethod('test.throws', () => {
            throw new Error('boom')
        })
        callableModule!()['test.throws']!()

        expect(returned()[0].error).toContain('boom')
    })

    test('returns after a promise settles', async () => {
        const { promise, resolve } = Promise.withResolvers<string>()
        registerJSMethod('test.async', () => promise)
        callableModule!()['test.async']!()
        expect(returned()).toEqual([])

        resolve('done')
        await vi.waitFor(() => expect(returned()).toEqual([{ result: 'done' }]))
    })

    test('echoes the native call id and hides it from the method', async () => {
        const seen: unknown[][] = []
        const { promise, resolve } = Promise.withResolvers<string>()
        registerJSMethod('test.id', (...args: unknown[]) => {
            seen.push(args)
            return promise
        })
        callableModule!()['test.id']!('a', { __kaoscordCallId: 7 })
        registerJSMethod('test.sync', () => 'now')
        callableModule!()['test.sync']!({ __kaoscordCallId: 8 })

        expect(seen).toEqual([['a']])
        expect(returned()).toEqual([{ id: 8, result: 'now' }])
        resolve('later')
        await vi.waitFor(() =>
            expect(returned()).toEqual([
                { id: 8, result: 'now' },
                { id: 7, result: 'later' },
            ]),
        )
    })

    test('answers native even when the method does not exist', () => {
        callableModule!()['test.missing']!({ __kaoscordCallId: 9 })

        expect(returned()).toEqual([
            { id: 9, error: expect.stringContaining('test.missing') },
        ])
    })

    test('warns when overwriting a method', () => {
        registerJSMethod('test.twice', () => {})
        registerJSMethod('test.twice', () => {})

        expect(logs.join('\n')).toContain(
            'Overwriting existing registered JS method: test.twice',
        )
    })
})
