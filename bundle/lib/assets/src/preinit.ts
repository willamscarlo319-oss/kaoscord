import {
    lookupModule,
    lookupModules,
    waitForModules,
} from '@kaoscord/modules/finders'
import {
    withDependencies,
    withName,
    withProps,
} from '@kaoscord/modules/finders/filters'
import { mDeps, mInitializingId } from '@kaoscord/modules/metro/patches'
import { getModuleDependencies } from '@kaoscord/modules/metro/utils'
import { proxify } from '@kaoscord/utils/proxy'
import { executeAssetSubscriptions, resolveAssetOverride } from './_internal'
import { cache, cacheAsset, markCacheComplete, Uncached } from './caches'
import type { Metro } from '@kaoscord/modules/types'
import type { ReactNative } from '@kaoscord/react/types'
import type { Asset, PackagerAsset } from './types'

const { relative } = withDependencies

const cachedOnly = { cached: true }

const unsubAR = waitForModules(
    withProps<ReactNative.AssetsRegistry>('registerAsset'),
    (exports, id) => {
        AssetsRegistryModuleId = id
        AssetsRegistry = exports as ReactNative.AssetsRegistry

        if (getModuleDependencies(id)!.length) {
            unsubAR()

            if (cache === Uncached) {
                const metroRequire = __r

                const firstAssetModuleId = id - 1
                for (const [mId, deps] of mDeps) {
                    if (mId < firstAssetModuleId) continue
                    if (deps.length === 1 && deps[0] === id) metroRequire(mId)
                }

                markCacheComplete()
            }

            return
        }

        const orig = exports.registerAsset
        exports.registerAsset = (asset: Asset) => {
            const result = orig(asset as PackagerAsset)

            if ((asset as PackagerAsset).__packager_asset) {
                asset.moduleId = mInitializingId
                cacheAsset(asset, mInitializingId!)
            }

            asset.id = result
            executeAssetSubscriptions(asset)

            return result
        }
    },
)

export let AssetsRegistryModuleId: Metro.ModuleID | undefined
export let AssetsRegistry: ReactNative.AssetsRegistry = proxify(() => {
    if (AssetsRegistryModuleId !== undefined) return __r(AssetsRegistryModuleId)

    const [, _classCallCheckModuleId] = lookupModule(
        withName('_classCallCheck'),
    )
    const [, _createClassModuleId] = lookupModule(withName('_createClass'))

    const withAssetSourceResolver = withDependencies([
        _classCallCheckModuleId,
        _createClassModuleId,
        relative(1),
        relative(2),
        null,
        null,
    ])

    for (const [, id] of lookupModules(withDependencies([[]]), {
        initialize: false,
    })) {
        const deps = getModuleDependencies(id)!

        if (withAssetSourceResolver(deps[0] + 1)) {
            const module = __r(id)
            if (module?.registerAsset) return (AssetsRegistry = module)
        }
    }

    throw new Error('assets-registry not found')
})

const unsubRAS = waitForModules(
    withName<{
        addCustomSourceTransformer: (
            transformer: (arg: { asset: Asset }) => unknown,
        ) => void
    }>('resolveAssetSource'),
    rAS => {
        unsubRAS()

        rAS.addCustomSourceTransformer(
            ({ asset }) =>
                resolveAssetOverride(asset) ??
                ((asset as PackagerAsset).__packager_asset ? undefined : asset),
        )
    },
    cachedOnly,
)

if (cache === Uncached) {
    AssetsRegistry.getAssetByID(0)
}
