import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import {
    addSettingsItemToSection,
    registerSettingsItems,
} from '@kaoscord/discord/modules/settings'
import { RouteNames, Setting } from './constants'
import { useAdminVisible } from './hooks'
import defer * as AdminScreen from './screens/AdminScreen'
import defer * as AuditScreen from './screens/AuditScreen'
import defer * as BadgesScreen from './screens/BadgesScreen'
import defer * as NoticesScreen from './screens/NoticesScreen'
import defer * as TeamScreen from './screens/TeamScreen'
import defer * as UserScreen from './screens/UserScreen'
import defer * as UsersScreen from './screens/UsersScreen'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'
import type { FC } from 'react'

const route = (
    setting: keyof typeof RouteNames,
    icon: string,
    getComponent: () => FC,
    extra: { usePredicate?: () => boolean } = {},
): SettingsItem => ({
    parent: null,
    type: 'route',
    IconComponent: () => <TableRowAssetIcon name={icon} />,
    useTitle: () => RouteNames[setting],
    screen: { route: RouteNames[setting], getComponent },
    ...extra,
})

registerSettingsItems({
    [Setting.Admin]: route(
        Setting.Admin,
        'ShieldUserIcon',
        () => AdminScreen.default,
        { usePredicate: useAdminVisible },
    ),
    [Setting.AdminUsers]: route(
        Setting.AdminUsers,
        'GroupIcon',
        () => UsersScreen.default,
    ),
    [Setting.AdminUser]: route(
        Setting.AdminUser,
        'UserIcon',
        () => UserScreen.default,
    ),
    [Setting.AdminTeam]: route(
        Setting.AdminTeam,
        'ShieldIcon',
        () => TeamScreen.default,
    ),
    [Setting.AdminAudit]: route(
        Setting.AdminAudit,
        'ListBulletsIcon',
        () => AuditScreen.default,
    ),
    [Setting.AdminBadges]: route(
        Setting.AdminBadges,
        'BadgeIcon',
        () => BadgesScreen.default,
    ),
    [Setting.AdminNotices]: route(
        Setting.AdminNotices,
        'AnnouncementsIcon',
        () => NoticesScreen.default,
    ),
})

addSettingsItemToSection('KAOSCORD', Setting.Admin)
