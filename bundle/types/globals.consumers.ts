import type {
    PluginApiExtensionsOptions,
    PluginOptions,
    UnscopedInitPluginApi,
    UnscopedPluginApi,
    UnscopedPreInitPluginApi,
} from '@kaoscord/plugins/types'

declare global {
    export function plugin<O extends PluginApiExtensionsOptions>(
        options: PluginOptions<O>,
    ): PluginOptions<O>

    export const kaoscord:
        | UnscopedPreInitPluginApi
        | UnscopedInitPluginApi
        | UnscopedPluginApi
}

export * from './globals'
