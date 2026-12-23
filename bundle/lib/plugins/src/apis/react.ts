import * as PluginApiReact_ from '@kaoscord/react'
import * as PluginApiReactJsxRuntime from '@kaoscord/react/jsx-runtime'
import * as PluginApiReactNative from '@kaoscord/react/native'
import { spreadDescriptors } from '.'

export type PluginApiReact = typeof PluginApiReact_ & {
    jsxRuntime: typeof PluginApiReactJsxRuntime
    native: typeof PluginApiReactNative
}

export const react: PluginApiReact = spreadDescriptors(PluginApiReact_, {
    jsxRuntime: PluginApiReactJsxRuntime,
    native: PluginApiReactNative,
})
