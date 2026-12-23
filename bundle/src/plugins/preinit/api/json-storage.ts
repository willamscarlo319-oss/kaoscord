import * as jsonStorage from '@kaoscord/json-storage'
import { exists, rm } from '@kaoscord/modules/native/fs'
import { pluginStorageDirFor } from '@kaoscord/plugins/constants'
import { defineLazyProperty } from '@kaoscord/utils/object'
import type { JsonStorage, JsonStorageOptions } from '@kaoscord/json-storage'
import type { AnyPlugin } from '@kaoscord/plugins/_'
import type { InitPluginApi, PreInitPluginApi } from '@kaoscord/plugins/types'
import type { AnyObject } from '@kaoscord/utils/types'

type PluginJsonStorageOptions = JsonStorageOptions & {
    file?: string
}

const storageOptions = new WeakMap<AnyPlugin, PluginJsonStorageOptions>()

export function preInit({ unscoped, decorate }: PreInitPluginApi) {
    unscoped.jsonStorage = jsonStorage

    decorate((plugin, { jsonStorage }) => {
        if (jsonStorage) storageOptions.set(plugin, jsonStorage)
    })
}

export function init({ decorate }: InitPluginApi) {
    const makePluginStorage = (
        plugin: AnyPlugin,
        opts?: PluginJsonStorageOptions,
    ) =>
        jsonStorage.getJsonStorage(
            jsonStorage.pluginStoragePathFor(plugin.manifest.id, opts?.file),
            opts,
        )

    decorate(plugin => {
        const opts = storageOptions.get(plugin)

        if (opts?.load) plugin.api.jsonStorage = makePluginStorage(plugin, opts)
        else
            defineLazyProperty(plugin.api, 'jsonStorage', () =>
                makePluginStorage(plugin, opts),
            )
    })
}

export async function deleteJsonStorageForPlugin(plugin: AnyPlugin) {
    const path = pluginStorageDirFor(plugin.manifest.id)
    if (await exists(path)) await rm(path)

    const api = plugin.api as
        | InitPluginApi<{ jsonStorage: AnyObject }>
        | undefined

    if (!api) return

    const storage = Object.getOwnPropertyDescriptor(api, 'jsonStorage')
        ?.value as JsonStorage<AnyObject> | undefined

    await storage?.get()
}
