import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { reloadApp } from '@kaoscord/modules/native/app'
import {
    isDefaultsOnlyBoot,
    requestNextBootDefaultsOnly,
} from '@kaoscord/plugins/_'
import { Setting } from '~plugins/start/settings/constants'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordEnterRecoveryModeSetting: SettingsItem = {
    parent: Setting.KaosCord,
    type: 'pressable',
    useIsDisabled: () => isDefaultsOnlyBoot,
    useTitle: () => 'Entrar no modo de recuperação',
    useDescription: () =>
        isDefaultsOnlyBoot
            ? 'Você está no modo de recuperação. Recarregue para sair.'
            : 'Inicia o KaosCord só com os plugins padrão uma vez. Use se algum plugin estiver causando problemas.',
    IconComponent: () => <TableRowAssetIcon name="ShieldIcon" />,
    onPress: () => {
        requestNextBootDefaultsOnly()
        reloadApp()
    },
}

export default KaosCordEnterRecoveryModeSetting
