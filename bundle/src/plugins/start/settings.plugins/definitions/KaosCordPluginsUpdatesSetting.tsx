import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { RouteNames, Setting } from '../constants'
import defer * as KaosCordPluginsUpdatesSettingScreen from '../screens/KaosCordPluginsUpdatesSettingScreen'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordPluginsUpdatesSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="DownloadIcon" />,
    useTitle: () => 'Atualizações de plugins',
    screen: {
        route: RouteNames[Setting.KaosCordPluginsUpdates],
        getComponent: () => KaosCordPluginsUpdatesSettingScreen.default,
    },
}

export default KaosCordPluginsUpdatesSetting
