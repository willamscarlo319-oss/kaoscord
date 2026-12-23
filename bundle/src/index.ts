import { callNativeMethod } from '@kaoscord/modules/native'
import { getErrorStack } from '@kaoscord/utils/error'
import { BuildEnvironment, FullVersion } from '~constants'
import type { Metro } from '@kaoscord/modules/types'

// @ts-expect-error
globalThis.ErrorUtils = {
    reportError: onError,
    reportFatalError: onError,
}

Object.defineProperty(globalThis, '__registerSegment', {
    configurable: true,
    set(registerSegment: Metro.RegisterSegmentFn) {
        // @ts-expect-error
        // biome-ignore lint/performance/noDelete: Prevent infinite set loop
        delete globalThis.__registerSegment
        globalThis.__registerSegment = registerSegment

        // @as-require
        import('./preinit')
    },
})

export function onError(error: unknown) {
    const stack = getErrorStack(error)

    callNativeMethod('kaoscord.alertError', [
        stack,
        `${FullVersion} (${BuildEnvironment})`,
    ])

    nativeLoggingHook(`\u001b[31m${stack}\u001b[0m`, 2)
}

declare module '@kaoscord/modules/native' {
    export interface NativeMethods {
        'kaoscord.alertError': [[error: string, version: string], void]
    }
}
