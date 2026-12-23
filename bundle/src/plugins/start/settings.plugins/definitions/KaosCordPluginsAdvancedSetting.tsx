import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { RouteNames, Setting } from '../constants'
import defer * as KaosCordPluginsAdvancedSettingScreen from '../screens/KaosCordPluginsAdvancedSettingScreen'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordPluginsAdvancedSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="SettingsIcon" />,
    useTitle: () => 'Avançado',
    screen: {
        route: RouteNames[Setting.KaosCordPluginsAdvanced],
        getComponent: () => KaosCordPluginsAdvancedSettingScreen.default,
    },
}

export default KaosCordPluginsAdvancedSetting
