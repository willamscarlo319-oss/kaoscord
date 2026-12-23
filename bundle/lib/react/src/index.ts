import { waitForModules } from '@kaoscord/modules/finders'
import { withProps } from '@kaoscord/modules/finders/filters'
import type { Metro } from '@kaoscord/modules/types'

export let ReactModuleId: Metro.ModuleID
export let ReactNativeModuleId: Metro.ModuleID
export let ReactJSXRuntimeModuleId: Metro.ModuleID

export let React: typeof import('react')
export let ReactNative: typeof import('react-native')
export let ReactJSXRuntime: typeof import('react/jsx-runtime')

let RtCount = 0

const unsubRt = waitForModules(
    withProps<typeof React>('useState'),
    (exports, id) => {
        if (RtCount++ === 2) return unsubRt()

        ReactModuleId = id
        React = exports
    },
)

const unsubRN = waitForModules(
    withProps<typeof ReactNative>('AppRegistry'),
    (exports, id) => {
        unsubRN()

        ReactNativeModuleId = id
        ReactNative = exports

        // @as-require
        import('./native/patches')
    },
    {
        cached: true,
    },
)

let RJsxRCount = 0

const unsubRJSXR = waitForModules(
    withProps<typeof ReactJSXRuntime>('jsxs'),
    (exports, id) => {
        if (RJsxRCount++ === 2) return unsubRJSXR()

        ReactJSXRuntimeModuleId = id
        ReactJSXRuntime = exports
    },
)
