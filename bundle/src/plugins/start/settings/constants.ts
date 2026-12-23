export const Setting = {
    KaosCord: 'KaosCord',

    KaosCordDiscord: 'KaosCordDiscord',
    KaosCordSourceRepository: 'KaosCordSourceRepository',
    KaosCordLicense: 'KaosCordLicense',
    Reload: 'Reload',
    KaosCordEnterRecoveryMode: 'KaosCordEnterRecoveryMode',

    KaosCordVersion: 'KaosCordVersion',
    LoaderVersion: 'LoaderVersion',
} as const

export const RouteNames = {
    [Setting.KaosCord]: 'KaosCord',
} as const
