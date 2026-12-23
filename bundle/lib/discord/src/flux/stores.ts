import { DispatcherModuleId } from '@kaoscord/discord/common/flux'
import { ImportTrackerModuleId } from '@kaoscord/discord/common/import-tracker'
import { lookupModule, waitForModules } from '@kaoscord/modules/finders'
import {
    anyOf,
    createFilterGenerator,
    withDependencies,
} from '@kaoscord/modules/finders/filters'
import { isModuleExportBad } from '@kaoscord/modules/metro/utils'
import { noop } from '@kaoscord/utils/callback'
import { cacheFilterResultForId } from '../../../modules/src/caches'
import { FilterResultFlags } from '../../../modules/src/finders/_internal'
import { FilterScopes } from '../../../modules/src/finders/filters/constants'
import type { Filter, FilterGenerator } from '@kaoscord/modules/finders/filters'
import type { DiscordModules } from '../types'

const _stores: Record<string, DiscordModules.Flux.Store> = {}

export const Stores = new Proxy(_stores, {
    ownKeys: target => Reflect.ownKeys(target),
    get: (target, prop: string) =>
        target[prop] ?? lookupModule(withStoreName(prop))[0],
})

export function getStore<T>(
    name: string,
    callback: (store: DiscordModules.Flux.Store<T>) => void,
) {
    const store = _stores[name]
    if (store) {
        callback(store as DiscordModules.Flux.Store<T>)
        return noop
    }

    return waitForModules(withStoreName<T>(name), callback, { cached: true })
}

const { last, unordered, ordered } = withDependencies

const withFluxStoreDeps = withDependencies(last([ImportTrackerModuleId])).and(
    anyOf(
        withDependencies(unordered([DispatcherModuleId])),
        withDependencies(
            unordered([ordered([DispatcherModuleId, ImportTrackerModuleId])]),
        ),
    ),
)

export type WithStore = FilterGenerator<
    <T>() => Filter<{
        Result: DiscordModules.Flux.Store<T>
        Scopes: [
            typeof FilterScopes.Uninitialized,
            typeof FilterScopes.Initialized,
        ]
    }>
>

export const withStore = createFilterGenerator(
    (_, id, exports, initialized) => {
        if (initialized)
            return (
                !isModuleExportBad(exports) && Boolean(exports._dispatchToken)
            )

        return withFluxStoreDeps(id, undefined, false)
    },
    () => 'kaoscord.discord.store',
    FilterScopes.Uninitialized | FilterScopes.Initialized,
) as WithStore

export type WithStoreName = FilterGenerator<
    <T>(name: string) => Filter<{
        Result: DiscordModules.Flux.Store<T>
        Scopes: [typeof FilterScopes.Initialized]
    }>
>

export const withStoreName = createFilterGenerator(
    ([name], _, exports) => {
        if (isModuleExportBad(exports)) return false

        const getNameMethod = exports.getName

        return (
            typeof getNameMethod === 'function' &&
            getNameMethod.length === 0 &&
            exports.getName() === name
        )
    },
    ([name]) => `kaoscord.discord.storeName(${name})`,
    FilterScopes.Initialized | FilterScopes.Uninitialized,
) as WithStoreName

waitForModules(withStore(), (store, id) => {
    const name = store.getName()
    cacheFilterResultForId(
        withStoreName.keyFor([name]),
        id,
        FilterResultFlags.Default,
    )
    Stores[name] = store
})
