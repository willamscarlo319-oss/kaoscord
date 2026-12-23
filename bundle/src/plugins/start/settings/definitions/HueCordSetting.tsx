import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { FullVersion } from '~/constants'
import KaosCordIcon from '~assets/KaosCordIcon'
import { RouteNames, Setting } from '../constants'
import defer * as KaosCordSettingScreen from '../screens/KaosCordSettingScreen'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordSetting: SettingsItem = {
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon id={KaosCordIcon} />,
    useTitle: () => 'KaosCord',
    useTrailing: () => FullVersion,
    screen: {
        route: RouteNames[Setting.KaosCord],
        getComponent: () => KaosCordSettingScreen.default,
    },
}

export default KaosCordSetting
