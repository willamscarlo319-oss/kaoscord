import { onAnyModuleFirstRequired } from '@kaoscord/modules/metro/subscriptions'
import { cache, cacheBlacklistedModule, Uncached } from '../caches'
import {
    global,
    metroImportAll,
    metroImportDefault,
    metroRequire,
} from './runtime'
import type { Metro, KaosCordMetro } from '../types'

export let mInitializingId: Metro.ModuleID | undefined
export const mUninitialized = new Set<Metro.ModuleID>()
export const mInitialized = new Set<Metro.ModuleID>()

export const mDeps = new Map<Metro.ModuleID, Metro.DependencyMap>()

export const mList: KaosCordMetro.ModuleList = new Map()

export const mSegmentDefiners: Array<
    ((moduleId: Metro.ModuleID) => void) | undefined
> = []
export const mModuleIdToSegmentId = new Map<Metro.ModuleID, number>()

const registerSegment: Metro.RegisterSegmentFn = (
    segmentId,
    moduleDefiner,
    moduleIds,
) => {
    mSegmentDefiners[segmentId] = moduleDefiner
    if (moduleIds) {
        for (const id of moduleIds) {
            if (!mList.has(id) && !mModuleIdToSegmentId.has(id)) {
                mModuleIdToSegmentId.set(id, segmentId)
            }
        }
    }
}

export function loadModuleFromSegment(
    moduleId: Metro.ModuleID,
): KaosCordMetro.ModuleDefinition | undefined {
    const segmentId = mModuleIdToSegmentId.get(moduleId) ?? 0
    const definer = mSegmentDefiners[segmentId]
    if (!definer) return undefined

    definer(moduleId)
    mModuleIdToSegmentId.delete(moduleId)

    applyBlacklist()

    return mList.get(moduleId)
}

const metroDefine = (
    factory: Metro.FactoryFn,
    id: Metro.ModuleID,
    dependencyMap: Metro.DependencyMap,
) => {
    mDeps.set(id, dependencyMap!)
    mUninitialized.add(id)

    const def: KaosCordMetro.ModuleDefinition = {
        flags: 0,
        module: undefined,
        factory: () => {
            handleFactoryCall(factory, def.module!)
        },
        importedAll: undefined,
        error: undefined,
    }

    mList.set(id, def)
}

const defineKey = `${__METRO_GLOBAL_PREFIX__}__d` as const

globalThis[defineKey] = function define(origFactory, id, deps) {
    metroRequire.importDefault = metroImportDefault
    metroRequire.importAll = metroImportAll

    globalThis[defineKey] = metroDefine
    metroDefine(origFactory, id, deps)
}

globalThis.__registerSegment = registerSegment

function handleFactoryCall(
    factory: Metro.FactoryFn,
    moduleObject: Metro.Module,
) {
    const prevId = mInitializingId
    mInitializingId = moduleObject.id!

    try {
        factory(
            global,
            metroRequire,
            metroImportDefault,
            metroImportAll,
            moduleObject,
            moduleObject.exports,
            mDeps.get(mInitializingId)!,
        )

        const { exports } = moduleObject

        if (mUninitialized.has(mInitializingId)) {
            switch (typeof exports) {
                case 'function':
                    mInitialized.add(mInitializingId)
                    break

                // biome-ignore lint/suspicious/noFallthroughSwitchClause: Intentional
                case 'object': {
                    if (Reflect.ownKeys(exports).length) {
                        mInitialized.add(mInitializingId)
                        break
                    }
                }

                default:
                    cacheBlacklistedModule(mInitializingId)
            }
        }
    } finally {
        mUninitialized.delete(mInitializingId)
        mInitializingId = prevId
    }
}

function applyBlacklist() {
    if (cache !== Uncached)
        for (const id of cache.blacklist) mUninitialized.delete(id)
}

const unsub = onAnyModuleFirstRequired(() => {
    unsub()
    applyBlacklist()
})
