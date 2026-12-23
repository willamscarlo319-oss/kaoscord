import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { isDefaultsOnlyBoot } from '@kaoscord/plugins/_'
import { useEnabledPluginCountInActiveSlot } from '@kaoscord/plugins/_/react'
import { RouteNames, Setting } from '../constants'
import defer * as KaosCordPluginsSettingScreen from '../screens/KaosCordPluginsSettingScreen'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordPluginsSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="PuzzlePieceIcon" />,
    useTitle: () => 'Plugins',
    useTrailing: () => {
        const count = useEnabledPluginCountInActiveSlot()
        return (
            `${count} ${count === 1 ? 'ativado' : 'ativados'}` +
            (isDefaultsOnlyBoot ? ' (recuperação)' : '')
        )
    },
    screen: {
        route: RouteNames[Setting.KaosCordPlugins],
        getComponent: () => KaosCordPluginsSettingScreen.default,
    },
}

export default KaosCordPluginsSetting
