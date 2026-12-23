import {
    addSettingsItemToSection,
    registerSettingsItems,
} from '@kaoscord/discord/modules/settings'
import { Setting } from './constants'
import KaosCordPluginsAdvancedSetting from './definitions/KaosCordPluginsAdvancedSetting'
import KaosCordPluginsBrowseSetting from './definitions/KaosCordPluginsBrowseSetting'
import KaosCordPluginsSetting from './definitions/KaosCordPluginsSetting'
import KaosCordPluginsUpdatesSetting from './definitions/KaosCordPluginsUpdatesSetting'

registerSettingsItems({
    [Setting.KaosCordPlugins]: KaosCordPluginsSetting,
    [Setting.KaosCordPluginsAdvanced]: KaosCordPluginsAdvancedSetting,
    [Setting.KaosCordPluginsBrowse]: KaosCordPluginsBrowseSetting,
    [Setting.KaosCordPluginsUpdates]: KaosCordPluginsUpdatesSetting,
})

addSettingsItemToSection('KAOSCORD', Setting.KaosCordPlugins, 1)
