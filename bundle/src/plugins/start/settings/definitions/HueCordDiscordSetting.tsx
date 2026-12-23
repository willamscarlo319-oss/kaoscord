import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { Linking } from 'react-native'
import { Setting } from '../constants'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordDiscordSetting: SettingsItem = {
    parent: Setting.KaosCord,
    IconComponent: () => <TableRowAssetIcon name="Discord" />,
    useTitle: () => 'Servidor do Discord',
    useDescription: () => __BUILD_DISCORD_SERVER_URL__ ?? '',
    onPress: () => {
        if (__BUILD_DISCORD_SERVER_URL__)
            Linking.openURL(__BUILD_DISCORD_SERVER_URL__)
    },
    type: 'pressable',
}

export default KaosCordDiscordSetting
