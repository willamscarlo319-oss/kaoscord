import { useSyncExternalStore } from 'react'
import type { PluginManifest } from '@kaoscord/plugins/types'
import type { PluginMatch, PluginMatchInfo } from './api'

const claims = new Set<PluginMatch>()
const listeners = new Set<() => void>()
let version = 0

function emit() {
    version++
    for (const listener of listeners) listener()
}

export function claimPlugins(match: PluginMatch) {
    claims.add(match)
    emit()

    return () => {
        if (claims.delete(match)) emit()
    }
}

function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

export function usePluginClaimsVersion() {
    return useSyncExternalStore(subscribe, () => version)
}

function matches(match: PluginMatch, plugin: PluginMatchInfo) {
    try {
        return match(plugin)
    } catch {
        return false
    }
}

const ThemesApiId = 'kaoscord.api.themes'

export const isSupportPlugin = (plugin: PluginMatchInfo) =>
    plugin.library ||
    plugin.id === ThemesApiId ||
    plugin.dependencies[ThemesApiId]?.optional === false

export function belongsOnPage(
    plugin: PluginMatchInfo,
    match?: PluginMatch,
    showLibraries = false,
    needsAttention = false,
) {
    if (match) return matches(match, plugin)
    if (isSupportPlugin(plugin) && !showLibraries && !needsAttention)
        return false
    for (const claim of claims) if (matches(claim, plugin)) return false
    return true
}

export function matchInfoOfManifest(manifest: PluginManifest): PluginMatchInfo {
    const dependencies: PluginMatchInfo['dependencies'] = {}
    for (const [id, spec] of Object.entries(manifest.dependencies ?? {}))
        dependencies[id] = { optional: Boolean(spec.optional) }

    const { id, name, description, author } = manifest
    return {
        id,
        name,
        description,
        author,
        dependencies,
        library: manifest.library === true,
    }
}
