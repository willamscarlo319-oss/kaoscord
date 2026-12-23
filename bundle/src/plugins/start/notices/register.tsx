import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import {
    addSettingsItemToSection,
    registerSettingsItems,
} from '@kaoscord/discord/modules/settings'
import { NoticesRoute, NoticesTitle, Setting } from './constants'
import { unreadLabel } from './format'
import { useNoticesSnapshot } from './hooks'
import defer * as NoticesScreen from './screens/NoticesScreen'

registerSettingsItems({
    [Setting.Notices]: {
        parent: null,
        type: 'route',
        IconComponent: () => <TableRowAssetIcon name="AnnouncementsIcon" />,
        useTitle: () => unreadLabel(NoticesTitle, useNoticesSnapshot().unread),
        screen: {
            route: NoticesRoute,
            getComponent: () => NoticesScreen.default,
        },
    },
})

addSettingsItemToSection('KAOSCORD', Setting.Notices)
