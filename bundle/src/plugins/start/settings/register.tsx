import {
    registerSettingsItems,
    registerSettingsSection,
} from '@kaoscord/discord/modules/settings'
import { Setting } from './constants'
import KaosCordDiscordSetting from './definitions/KaosCordDiscordSetting'
import KaosCordLicenseSetting from './definitions/KaosCordLicenseSetting'
import KaosCordSetting from './definitions/KaosCordSetting'
import KaosCordSourceRepositorySetting from './definitions/KaosCordSourceRepositorySetting'
import KaosCordVersionSetting from './definitions/KaosCordVersionSetting'
import LoaderVersionSetting from './definitions/LoaderVersionSetting'
import ReloadSetting from './definitions/ReloadSetting'

registerSettingsItems({
    [Setting.KaosCord]: KaosCordSetting,
    [Setting.KaosCordSourceRepository]: KaosCordSourceRepositorySetting,
    [Setting.KaosCordLicense]: KaosCordLicenseSetting,
    [Setting.KaosCordDiscord]: KaosCordDiscordSetting,
    [Setting.Reload]: ReloadSetting,
    [Setting.KaosCordVersion]: KaosCordVersionSetting,
    [Setting.LoaderVersion]: LoaderVersionSetting,
})

registerSettingsSection('KAOSCORD', {
    label: 'KaosCord',
    settings: [Setting.KaosCord],
})
