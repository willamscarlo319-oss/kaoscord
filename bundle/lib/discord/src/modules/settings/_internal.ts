import { noop } from '@kaoscord/utils/callback'
import type {
    SettingsItem,
    SettingsModulesLoadedSubscription,
    SettingsSection,
} from '.'

export const sSections: Record<string, SettingsSection> = {}
export const sConfig: Record<string, SettingsItem> = {}

export const sSubscriptions = new Set<SettingsModulesLoadedSubscription>()

export const sRefresher = {
    navigator: 0,
    overviewScreen: 0,
    callNavigator: noop,
    callOverviewScreen: noop,
    callSearchableSettingsList: noop,
}
