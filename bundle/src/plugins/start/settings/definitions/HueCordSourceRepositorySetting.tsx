import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { Linking } from 'react-native'
import { Setting } from '../constants'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordSourceRepositorySetting: SettingsItem = {
    parent: Setting.KaosCord,
    IconComponent: () => <TableRowAssetIcon name="PaperIcon" />,
    useTitle: () => 'Código-fonte',
    useDescription: () => __BUILD_SOURCE_REPOSITORY_URL__,
    onPress: () => {
        Linking.openURL(__BUILD_SOURCE_REPOSITORY_URL__)
    },
    type: 'pressable',
}

export default KaosCordSourceRepositorySetting
