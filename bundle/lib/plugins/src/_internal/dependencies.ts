import { isPluginStopped } from './predicates'
import { getInternalPluginMeta, pList } from './registry'
import {
    isPluginEnabledByDefault,
    isPluginEnabledInActiveSlot,
    isPluginRequiredByUserInActiveSlot,
} from './state'
import type { AnyPlugin } from './types'

export function getPluginDependencies(
    plugin: AnyPlugin,
    throwOnMissing = true,
): AnyPlugin[] {
    const { dependencies, id } = plugin.manifest
    const deps: AnyPlugin[] = []
    const { unsatisfiedOptionalDependencies } = getInternalPluginMeta(plugin)

    if (dependencies)
        for (const [depId, spec] of Object.entries(dependencies)) {
            const dep = pList.get(depId)

            if (dep) {
                if (
                    !spec.optional ||
                    (isPluginEnabledInActiveSlot(dep) &&
                        !unsatisfiedOptionalDependencies.has(depId))
                )
                    deps.push(dep)
            } else if (!spec.optional && throwOnMissing)
                throw new Error(
                    `Plugin "${id}" depends on unregistered plugin "${depId}"`,
                )
        }

    return deps
}

export function getMissingPluginDependencies(plugin: AnyPlugin): string[] {
    const { dependencies } = plugin.manifest
    if (!dependencies) return []

    const missing: string[] = []
    for (const [depId, spec] of Object.entries(dependencies))
        if (!spec.optional && !pList.has(depId)) missing.push(depId)

    return missing
}

export function getPluginDependents(
    plugin: AnyPlugin,
    includeOptionals = false,
): AnyPlugin[] {
    const { id } = plugin.manifest
    const dependents: AnyPlugin[] = []
    const enabled = isPluginEnabledInActiveSlot(plugin)

    for (const p of pList.values()) {
        const spec = p.manifest.dependencies?.[id]
        if (!spec) continue

        if (!spec.optional) dependents.push(p)
        else if (
            includeOptionals &&
            enabled &&
            !getInternalPluginMeta(p).unsatisfiedOptionalDependencies.has(id)
        )
            dependents.push(p)
    }

    return dependents
}

export function getLinkedDependents(plugin: AnyPlugin): AnyPlugin[] {
    const { id } = plugin.manifest
    const dependents: AnyPlugin[] = []

    for (const p of pList.values()) {
        const spec = p.manifest.dependencies?.[id]
        if (!spec) continue
        if (isPluginStopped(p)) continue

        if (
            !spec.optional ||
            getInternalPluginMeta(p).linkedDependencies.has(id)
        )
            dependents.push(p)
    }

    return dependents
}

export function getLinkedOptionalDependents(plugin: AnyPlugin): AnyPlugin[] {
    const { id } = plugin.manifest
    return getLinkedDependents(plugin).filter(
        p => p.manifest.dependencies?.[id]?.optional,
    )
}

export function getUnsatisfiedPluginDependencies(plugin: AnyPlugin): string[] {
    const { unsatisfiedOptionalDependencies } = getInternalPluginMeta(plugin)

    return Object.keys(plugin.manifest.dependencies ?? {}).filter(
        depId =>
            unsatisfiedOptionalDependencies.has(depId) || !pList.has(depId),
    )
}

export function getUnusedPluginDependencies(plugin: AnyPlugin): AnyPlugin[] {
    const removed = new Set([plugin])
    const unused: AnyPlugin[] = []

    const isUnused = (dep: AnyPlugin) =>
        !removed.has(dep) &&
        isPluginEnabledInActiveSlot(dep) &&
        !isPluginRequiredByUserInActiveSlot(dep) &&
        !isPluginEnabledByDefault(dep) &&
        getPluginDependents(dep, true).every(
            p => removed.has(p) || !isPluginEnabledInActiveSlot(p),
        )

    let changed = true
    while (changed) {
        changed = false
        for (const p of removed)
            for (const dep of getPluginDependencies(p, false))
                if (isUnused(dep)) {
                    removed.add(dep)
                    unused.push(dep)
                    changed = true
                }
    }

    return unused
}

export function getRelinkableDependents(plugin: AnyPlugin): AnyPlugin[] {
    const { id } = plugin.manifest
    const dependents: AnyPlugin[] = []

    for (const p of pList.values()) {
        if (!p.manifest.dependencies?.[id]?.optional) continue
        if (isPluginStopped(p)) continue

        const meta = getInternalPluginMeta(p)
        if (meta.linkedDependencies.has(id)) continue
        if (meta.unsatisfiedOptionalDependencies.has(id)) continue

        dependents.push(p)
    }

    return dependents
}
