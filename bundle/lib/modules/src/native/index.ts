import { getCurrentStack, getErrorStack } from '@kaoscord/utils/error'
import { ExposedJSMethods } from './_internal'
import type { AnyFunction } from '@kaoscord/utils/types'

const turboModuleProxy = globalThis.__turboModuleProxy

export function getNativeModule<T>(name: string): T | null {
    const module = turboModuleProxy?.(name) ?? nativeModuleProxy[name]

    if (module) return module as T

    throw new Error(`Unable to access native module: ${name}`)
}

const nativeSyncCall = (payload: object) => {
    const bridge = (globalThis as any)[Symbol.for('kaoscord.bridge.call.sync')]
    if (bridge) return bridge(payload)

    const Bridge = getNativeModule<{
        getBBox(handle: number, options: object): object
    }>('RNSVGRenderableModule')!
    return Bridge.getBBox(0, payload)
}

const nativeAsyncCall = (payload: object) => {
    const bridgeAsync = (globalThis as any)[
        Symbol.for('kaoscord.bridge.call.async')
    ]
    if (bridgeAsync) return bridgeAsync(payload)

    const BridgePromise = getNativeModule<{
        readAsDataURL(map: object): Promise<any>
    }>('FileReaderModule')!
    return BridgePromise.readAsDataURL(payload)
}

function makePayload(name: string, args: any[]): object {
    return {
        kaoscord: {
            method: name,
            args: args,
        },
    }
}

export async function callNativeMethod<N extends MethodName>(
    name: N,
    args: MethodArgs<N>,
): Promise<MethodResult<N>> {
    try {
        const result = await nativeAsyncCall(makePayload(name, args))

        if (result && typeof result === 'object') {
            if ('error' in result) throw result.error
            if ('result' in result) return result.result as MethodResult<N>
        }

        throw 'O módulo não retornou um resultado válido. O hook nativo deve ter falhado.'
    } catch (error) {
        throw new Error(`A chamada falhou: ${error}`)
    }
}

export function callNativeMethodSync<N extends MethodName>(
    name: N,
    args: MethodArgs<N>,
): MethodResult<N> {
    try {
        const result = nativeSyncCall(makePayload(name, args))

        if ('error' in result) throw result.error
        if ('result' in result) return result.result as MethodResult<N>

        throw 'O módulo não retornou um resultado válido. O hook nativo deve ter falhado.'
    } catch (error) {
        throw new Error(`A chamada falhou: ${error}`)
    }
}

export function getBridgeInfo(): BridgeInfo | null {
    try {
        return callNativeMethodSync('kaoscord.info', [])
    } catch (e) {
        nativeLoggingHook(
            `\u001b[31mFailed to get native bridge info: ${e}\u001b[0m`,
            2,
        )
        return null
    }
}

const CallableReturnNativeMethodName = 'kaoscord.__callableReturn' as const
const CallableModuleName = 'KaosCordBridge'

export function registerJSMethod(name: string, method: AnyFunction) {
    if (__DEV__ && ExposedJSMethods[name])
        nativeLoggingHook(
            `\u001b[33mWarning: Overwriting existing registered JS method: ${name}\n${getCurrentStack()}\u001b[0m`,
            1,
        )

    ExposedJSMethods[name] = _wrapJSMethod(method)
}

const CallIdKey = '__kaoscordCallId'

function _splitCallId(args: any[]): [number | undefined, any[]] {
    const last = args[args.length - 1]
    if (
        last &&
        typeof last === 'object' &&
        typeof last[CallIdKey] === 'number' &&
        Object.keys(last).length === 1
    )
        return [last[CallIdKey], args.slice(0, -1)]
    return [undefined, args]
}

function _wrapJSMethod(method: AnyFunction) {
    return (...rawArgs: any[]) => {
        const [id, args] = _splitCallId(rawArgs)
        const reply = (payload: object) =>
            _returnJSCall(id === undefined ? payload : { id, ...payload })
        try {
            const ret = method(...args)
            if (ret instanceof Promise)
                ret.then(
                    result => reply({ result: result ?? null }),
                    error => reply({ error: getErrorStack(error) }),
                )
            else reply({ result: ret ?? null })
        } catch (error) {
            reply({ error: getErrorStack(error) })
        }
    }
}

function _returnJSCall(payload: object) {
    callNativeMethodSync(CallableReturnNativeMethodName, [payload])
}

RN$registerCallableModule(
    CallableModuleName,
    () =>
        new Proxy(ExposedJSMethods, {
            get(target, prop: string) {
                const method = target[prop]
                if (!method)
                    return _wrapJSMethod(() => {
                        throw new Error(`JS method not found: ${prop}`)
                    })
                return method
            },
        }),
)

export interface BridgeInfo {
    name: string
    version: number
}

export type MethodName = Extract<keyof NativeMethods, string>
export type MethodArgs<T extends MethodName> = NativeMethods[T][0]
export type MethodResult<T extends MethodName> = NativeMethods[T][1]

export interface NativeMethods {
    'kaoscord.info': [[], BridgeInfo]
    [CallableReturnNativeMethodName]: [[payload: object], void]
}
