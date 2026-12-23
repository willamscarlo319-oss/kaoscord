import { noop } from '@kaoscord/utils/callback'
import { sLoaded } from '../../start'
import { sConfig, sRefresher, sSections, sSubscriptions } from './_internal'
import type { DiscordModules } from '../../types'

export type SettingsItem = DiscordModules.Modules.Settings.SettingsItem
export type SettingsSection = DiscordModules.Modules.Settings.SettingsSection

export type SettingsModulesLoadedSubscription = () => void

export function isSettingsModulesLoaded() {
    return sLoaded
}

export function onSettingsModulesLoaded(
    subcription: SettingsModulesLoadedSubscription,
) {
    if (isSettingsModulesLoaded()) {
        subcription()
        return noop
    }

    sSubscriptions.add(subcription)
    return () => {
        sSubscriptions.delete(subcription)
    }
}

export function registerSettingsSection(key: string, section: SettingsSection) {
    sSections[key] = section
    return () => {
        delete sSections[key]
    }
}

export function registerSettingsItem(key: string, item: SettingsItem) {
    sConfig[key] = item
    return () => {
        delete sConfig[key]
    }
}

export function registerSettingsItems(record: Record<string, SettingsItem>) {
    Object.assign(sConfig, record)
    return () => {
        for (const key of Object.keys(record)) delete sConfig[key]
    }
}

export function addSettingsItemToSection(
    key: string,
    item: string,
    index?: number,
): () => void
export function addSettingsItemToSection(
    key: string,
    fn: (items: string[]) => string[],
): () => void
export function addSettingsItemToSection(
    key: string,
    item: string | ((items: string[]) => string[]),
    index = -1,
) {
    const section = sSections[key]
    if (!section) throw new Error(`Section "${key}" does not exist`)

    if (typeof item === 'function') {
        const before = [...section.settings]
        const after = [...item(before)]
        const added = after.filter(i => !before.includes(i))
        const removed = before.filter(i => !after.includes(i))
        if (removed.length > 0)
            throw new Error(
                `Cannot remove settings items from section "${key}"`,
            )

        section.settings = after

        return () => {
            section.settings = section.settings.filter(i => !added.includes(i))
        }
    } else {
        const actualIndex =
            index < 0 ? section.settings.length + (index + 1) : index
        section.settings.splice(actualIndex, 0, item)

        return () => {
            const idx = section.settings.indexOf(item)
            if (idx !== -1) section.settings.splice(idx, 1)
        }
    }
}

function refreshSettingsOverviewScreen() {
    sRefresher.overviewScreen++
    sRefresher.callOverviewScreen()
}

function refreshSettingsNavigator() {
    sRefresher.navigator++
    sRefresher.callNavigator()
    sRefresher.callSearchableSettingsList()
}

export function refreshSettings() {
    refreshSettingsOverviewScreen()
    refreshSettingsNavigator()
}
