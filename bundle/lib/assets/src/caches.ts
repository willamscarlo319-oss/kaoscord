import { callNativeMethod, callNativeMethodSync } from '@kaoscord/modules/native'
import { debounce } from '@kaoscord/utils/callback'
import type { Metro } from '@kaoscord/modules/types'
import type { Asset } from './types'

const ExpectedCacheVersion = 2

export const Uncached: Cache = {
    data: {},
    version: ExpectedCacheVersion,
}

export let cache: Cache =
    callNativeMethodSync('kaoscord.caches.assets.read', []) ?? Uncached

if (cache.version !== ExpectedCacheVersion) {
    Uncached.outdated = true
    cache = Uncached
}

export interface Cache {
    data: {
        [key: Asset['name']]: {
            [key: Asset['type']]: Metro.ModuleID
        }
    }
    version: number
    outdated?: boolean
}

const save = debounce(() => {
    callNativeMethod('kaoscord.caches.assets.write', [cache.data])
}, 1000)

let complete = cache !== Uncached

export function markCacheComplete() {
    complete = true
    save()
}

export function cacheAsset(asset: Asset, moduleId: Metro.ModuleID) {
    const reg = (cache.data[asset.name] ??= {})
    reg[asset.type] = moduleId

    if (complete) save()
}

declare module '@kaoscord/modules/native' {
    interface NativeMethods {
        'kaoscord.caches.assets.read': [[], Cache | null]
        'kaoscord.caches.assets.write': [[data: Cache['data']], void]
    }
}
