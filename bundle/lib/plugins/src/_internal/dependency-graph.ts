import { getPluginDependencies, isPluginStartable } from '../_internal'
import { pApis } from './decorators'
import { isReservedDependency } from './manifest'
import type { AnyPlugin } from '../_internal'

export const pRootNodes = new Set<AnyPlugin>()
export const pLeafOrSingleNodes = new Set<AnyPlugin>()

const visited = new Set<AnyPlugin>()

export const pListOrdered: AnyPlugin[] = []
export const pPending = new Set<AnyPlugin>()

export {
    ApiDependencyId,
    DiscordDependencyId,
    isReservedDependency,
} from './manifest'

function hasGraphableDependencies(plugin: AnyPlugin): boolean {
    const deps = plugin.manifest.dependencies
    if (!deps) return false
    for (const id in deps) if (!isReservedDependency(id)) return true
    return false
}

export function computePendingNodes() {
    for (const plugin of pPending)
        if (isPluginStartable(plugin)) resolvePluginGraph(plugin)

    const apis: AnyPlugin[] = []

    for (const plugin of pLeafOrSingleNodes) {
        if (pApis.has(plugin)) apis.push(plugin)
        else pListOrdered.unshift(plugin)
    }

    for (const plugin of apis) pListOrdered.unshift(plugin)

    const ordered = new Set(pListOrdered)
    for (const plugin of pRootNodes) orderAfterDependencies(plugin, ordered)

    pPending.clear()
    pLeafOrSingleNodes.clear()
    pRootNodes.clear()
    visited.clear()
}

function orderAfterDependencies(plugin: AnyPlugin, ordered: Set<AnyPlugin>) {
    if (ordered.has(plugin) || visited.has(plugin)) return
    visited.add(plugin)

    for (const dep of getPluginDependencies(plugin, false))
        orderAfterDependencies(dep, ordered)

    ordered.add(plugin)
    pListOrdered.push(plugin)
}

export function resolvePluginGraph(plugin: AnyPlugin) {
    if (hasGraphableDependencies(plugin)) {
        pRootNodes.add(plugin)

        for (const dep of getPluginDependencies(plugin, false))
            if (hasGraphableDependencies(dep)) pRootNodes.delete(dep)
    } else pLeafOrSingleNodes.add(plugin)
}
