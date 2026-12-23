import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { reloadApp } from '@kaoscord/modules/native/app'
import { Setting } from '../constants'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const ReloadSetting: SettingsItem = {
    parent: Setting.KaosCord,
    IconComponent: () => <TableRowAssetIcon name="RetryIcon" />,
    useTitle: () => 'Recarregar app',
    onPress: () => {
        reloadApp()
    },
    type: 'pressable',
}

export default ReloadSetting
