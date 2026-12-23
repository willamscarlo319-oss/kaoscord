import { createKnownSettings } from './overview'

const seen = new Set<string>()
let known = createKnownSettings([], () => {})

export function initKnownSettings(
    initial: string[],
    save: (ids: string[]) => void,
) {
    known = createKnownSettings(initial, save)
    for (const id of seen) known.remember(id)
}

export function rememberSettings(id: string) {
    seen.add(id)
    known.remember(id)
}

export function forgetSettings(id: string) {
    seen.delete(id)
    known.forget(id)
}

export const hasSettings = (plugin: {
    manifest: { id: string }
    SettingsComponent?: unknown
}) => plugin.SettingsComponent !== undefined || known.has(plugin.manifest.id)
