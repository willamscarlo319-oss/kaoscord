import { getAssetByName } from '@kaoscord/assets'
import { ImportTrackerModuleId } from '@kaoscord/discord/common/import-tracker'
import { TokensModuleId } from '@kaoscord/discord/common/tokens'
import { lookupModule } from '@kaoscord/modules/finders'
import {
    createFilterGenerator,
    withDependencies,
} from '@kaoscord/modules/finders/filters'
import { isModuleExportBad } from '@kaoscord/modules/metro/utils'
import { FilterScopes } from '../../modules/src/finders/filters/constants'
import type { DiscordModules } from '@kaoscord/discord/types'
import type { Filter, FilterGenerator } from '@kaoscord/modules/finders/filters'
import type { Metro } from '@kaoscord/modules/types'

const { last } = withDependencies

const depsFilters: Record<string, Filter> = {}

function depsFilterFor(names: string[]) {
    const key = names.join(',')
    const cached = depsFilters[key]
    if (cached) return cached

    const assets = names.length > 1 ? names.slice(1) : names
    const mids: Metro.ModuleID[] = []

    for (const name of assets) {
        const mid = getAssetByName(name)?.moduleId
        if (!mid) return

        mids.push(mid)
    }

    const [firstMid, ...restMids] = [...mids].sort((a, b) => a - b)

    return (depsFilters[key] = withDependencies(
        last([
            TokensModuleId,
            firstMid,
            null,
            ...restMids,
            ImportTrackerModuleId,
        ]),
    ))
}

export type WithGeneratedIconComponent = FilterGenerator<
    <N extends string>(
        name: N,
        ...assets: string[]
    ) => Filter<{
        Result: { [K in N]: DiscordModules.Components.BaseIconImage }
        Scopes: [
            typeof FilterScopes.Uninitialized,
            typeof FilterScopes.Initialized,
        ]
    }>
>

export const withGeneratedIconComponent = createFilterGenerator<
    Parameters<WithGeneratedIconComponent>
>(
    (names, id, exports, initialized) => {
        if (initialized && isModuleExportBad(exports)) return false

        return depsFilterFor(names)?.(id, exports, initialized) ?? false
    },
    names => `kaoscord.utils.discord.generatedIconComponent(${names.join(',')})`,
    FilterScopes.Uninitialized | FilterScopes.Initialized,
) as WithGeneratedIconComponent

export function lookupGeneratedIconComponent<N extends string>(
    ...names: [N, ...string[]]
) {
    for (const name of names) {
        let badFind = false
        if (__DEV__) {
            if (!getAssetByName(name)) {
                badFind = true
                warnUnregisteredAsset(name)
            }
        } else if (!getAssetByName(name)) return
        if (__DEV__ && badFind) return
    }

    const [module] = lookupModule(withGeneratedIconComponent(...names))

    return module?.[names[0]] as
        | DiscordModules.Components.BaseIconImage
        | undefined
}

function warnUnregisteredAsset(name: string) {
    nativeLoggingHook(
        `\u001b[31mAsset "${name}" is not registered. Cannot get module ID to filter by.\u001b[0m`,
        2,
    )
}
