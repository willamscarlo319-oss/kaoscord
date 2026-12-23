import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { RouteNames, Setting } from '../constants'
import defer * as KaosCordPluginsBrowseSettingScreen from '../screens/KaosCordPluginsBrowseSettingScreen'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordPluginsBrowseSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name="PlusLargeIcon" />,
    useTitle: () => 'Explorar plugins',
    screen: {
        route: RouteNames[Setting.KaosCordPluginsBrowse],
        getComponent: () => KaosCordPluginsBrowseSettingScreen.default,
    },
}

export default KaosCordPluginsBrowseSetting
