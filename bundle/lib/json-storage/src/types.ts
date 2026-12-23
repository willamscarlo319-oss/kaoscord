import type { AnyObject } from '@kaoscord/utils/types'
import type { JsonStorage, JsonStorageOptions } from '.'

declare module '@kaoscord/plugins/types' {
    export interface UnscopedPreInitPluginApi {
        jsonStorage: typeof import('@kaoscord/json-storage')
    }

    export interface PluginApiExtensionsOptions {
        jsonStorage?: AnyObject
    }

    export interface PluginOptions<O extends PluginApiExtensionsOptions> {
        jsonStorage?: JsonStorageOptions<NonNullable<O['jsonStorage']>> & {
            file?: string
        }
    }

    export interface InitPluginApi<O extends PluginApiExtensionsOptions> {
        jsonStorage: JsonStorage<NonNullable<O['jsonStorage']>>
    }
}
