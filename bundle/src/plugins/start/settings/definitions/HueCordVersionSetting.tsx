import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { BuildEnvironment, FullVersion } from '~/constants'
import KaosCordIcon from '~assets/KaosCordIcon'
import { Setting } from '../constants'
import { CopyableSetting } from './shared'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordVersionSetting: SettingsItem = CopyableSetting(
    {
        parent: Setting.KaosCord,
        IconComponent: () => <TableRowAssetIcon id={KaosCordIcon} />,
        useTitle: () => 'KaosCord',
    },
    () => `${FullVersion} (${BuildEnvironment})`,
)

export default KaosCordVersionSetting
