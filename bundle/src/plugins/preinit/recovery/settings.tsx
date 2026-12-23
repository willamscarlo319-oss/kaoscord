import {
    onSettingsModulesLoaded,
    registerSettingsItem,
} from '@kaoscord/discord/modules/settings'
import { Setting } from '~plugins/start/settings/constants'
import KaosCordEnterRecoveryModeSetting from './definitions/KaosCordEnterRecoveryModeSetting'

onSettingsModulesLoaded(() => {
    registerSettingsItem(
        Setting.KaosCordEnterRecoveryMode,
        KaosCordEnterRecoveryModeSetting,
    )
})
