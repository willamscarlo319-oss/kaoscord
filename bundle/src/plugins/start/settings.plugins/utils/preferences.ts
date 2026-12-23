import { useMemo, useSyncExternalStore } from 'react'
import { createFreshTracker } from './fresh'
import { createLanguage, localize } from './language'
import type { Localizable, PluginLanguage } from './language'

export interface PreferencesStorage {
    language?: PluginLanguage
    seenPlugins?: string[]
}

let language = createLanguage(undefined, () => {})
let fresh: ReturnType<typeof createFreshTracker> | undefined

const NoFresh: ReadonlySet<string> = new Set()

export function initPreferences(
    settings: PreferencesStorage,
    save: (change: PreferencesStorage) => void,
) {
    language = createLanguage(settings.language, value =>
        save({ language: value }),
    )
    fresh = createFreshTracker(settings.seenPlugins, seenPlugins =>
        save({ seenPlugins }),
    )
}

const subscribe = (listener: () => void) => language.subscribe(listener)
const current = () => language.get()

export const usePluginLanguage = () => useSyncExternalStore(subscribe, current)

export const setPluginLanguage = (value: PluginLanguage) => language.set(value)

export const markFreshPlugins = (ids: Iterable<string>) =>
    fresh?.mark(ids) ?? NoFresh

export function useLocalized(info: Localizable) {
    const value = usePluginLanguage()
    const { name, description, i18n } = info
    return useMemo(
        () => localize({ name, description, i18n }, value),
        [name, description, i18n, value],
    )
}
