import { vi } from 'vitest'

vi.mock('@kaoscord/modules/native', () => import('./mocks/native'))
vi.mock('~constants', () => ({ FullVersion: 'test' }))

import { logs } from './mocks/globals'
import { nativeCalls } from './mocks/native'

const { cache } = await import('../src/caches')
const { noDefaultExportsCache } = await import('../src/finders/_internal')
const {
    mDeps,
    mInitialized,
    mList,
    mModuleIdToSegmentId,
    mSegmentDefiners,
    mUninitialized,
} = await import('../src/metro/patches')
const { mErrorChain, metroRequire } = await import('../src/metro/runtime')
const { sInitialize, sInitializeAny, sRequire, sRequireAny } = await import(
    '../src/metro/subscriptions/_internal'
)

export type Factory = (module: { exports: any }) => void

export function defineModule(
    id: number,
    factory: Factory = () => {},
    deps: number[] = [],
) {
    globalThis.__d((_g, _r, _d, _a, module) => factory(module), id, deps)
}

export function define(id: number, exports: unknown, deps: number[] = []) {
    defineModule(
        id,
        module => {
            module.exports = exports
        },
        deps,
    )
    return metroRequire(id)
}

export function reset() {
    for (const key of Object.keys(cache.finds)) delete cache.finds[key]
    cache.blacklist.length = 0
    for (const store of [
        mDeps,
        mInitialized,
        mList,
        mModuleIdToSegmentId,
        mUninitialized,
        noDefaultExportsCache,
        sInitialize,
        sInitializeAny,
        sRequire,
        sRequireAny,
    ])
        store.clear()
    mSegmentDefiners.length = 0
    mErrorChain.length = 0
    logs.length = 0
    nativeCalls.length = 0
}
