import { describe, expect, test } from 'vitest'
import { guardDispatcher } from './guard'

function setup() {
    const handlers = new Map<string, Set<(payload: unknown) => void>>()
    const target = {
        subscribe(type: string, handler: (payload: unknown) => void) {
            if (!handlers.has(type)) handlers.set(type, new Set())
            handlers.get(type)!.add(handler)
        },
        unsubscribe(type: string, handler: (payload: unknown) => void) {
            handlers.get(type)?.delete(handler)
        },
        dispatch(payload: { type: string }) {
            for (const handler of handlers.get(payload.type) ?? [])
                handler(payload)
            return 'original'
        },
    }
    const errors: [string, unknown][] = []
    return {
        errors,
        guarded: guardDispatcher(target, (type, error) =>
            errors.push([type, error]),
        ),
        handlers,
        target,
    }
}

describe('guardDispatcher', () => {
    test('erro de um plugin não chega ao Discord nem para os outros', () => {
        const { guarded, target, errors } = setup()
        const failure = new Error('quebrou')
        const seen: unknown[] = []
        guarded.subscribe('CONNECTION_OPEN', () => {
            throw failure
        })
        guarded.subscribe('CONNECTION_OPEN', payload => seen.push(payload))
        const payload = { type: 'CONNECTION_OPEN' }
        expect(() => target.dispatch(payload)).not.toThrow()
        expect(seen).toEqual([payload])
        expect(errors).toEqual([['CONNECTION_OPEN', failure]])
    })

    test('inscrição do próprio Discord continua igual', () => {
        const { target } = setup()
        target.subscribe('A', () => {
            throw new Error('do Discord')
        })
        expect(() => target.dispatch({ type: 'A' })).toThrow('do Discord')
    })

    test('desinscrever funciona, mesmo com a função em dois eventos', () => {
        const { guarded, handlers } = setup()
        const handler = () => {}
        guarded.subscribe('A', handler)
        guarded.subscribe('B', handler)
        guarded.subscribe('A', handler)
        expect(handlers.get('A')?.size).toBe(1)
        guarded.unsubscribe('A', handler)
        expect(handlers.get('A')?.size).toBe(0)
        expect(handlers.get('B')?.size).toBe(1)
    })

    test('trocar o dispatch vale para o Discord também', () => {
        const { guarded, target } = setup()
        guarded.dispatch = () => 'trocado'
        expect(target.dispatch({ type: 'A' })).toBe('trocado')
        expect(guarded.dispatch({ type: 'A' })).toBe('trocado')
    })

    test('manipulador assíncrono que falha também é avisado', async () => {
        const { guarded, target, errors } = setup()
        guarded.subscribe('A', async () => {
            throw new Error('depois')
        })
        target.dispatch({ type: 'A' })
        await Promise.resolve()
        await Promise.resolve()
        expect(errors).toHaveLength(1)
    })
})
