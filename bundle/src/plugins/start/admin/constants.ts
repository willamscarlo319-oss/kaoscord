export const Setting = {
    Admin: 'KaosCordAdmin',
    AdminUsers: 'KaosCordAdminUsers',
    AdminUser: 'KaosCordAdminUser',
    AdminTeam: 'KaosCordAdminTeam',
    AdminAudit: 'KaosCordAdminAudit',
    AdminBadges: 'KaosCordAdminBadges',
    AdminNotices: 'KaosCordAdminNotices',
} as const

export const RouteNames = {
    [Setting.Admin]: 'Administração',
    [Setting.AdminUsers]: 'Usuários do KaosCord',
    [Setting.AdminUser]: 'Usuário do KaosCord',
    [Setting.AdminTeam]: 'Equipe do KaosCord',
    [Setting.AdminAudit]: 'Registro de ações',
    [Setting.AdminBadges]: 'Badges do KaosCord',
    [Setting.AdminNotices]: 'Avisos do KaosCord',
} as const
