export const Setting = {
    KaosCordPlugins: 'KaosCordPlugins',
    KaosCordPluginsAdvanced: 'KaosCordPluginsAdvanced',
    KaosCordPluginsBrowse: 'KaosCordPluginsBrowse',
    KaosCordPluginsUpdates: 'KaosCordPluginsUpdates',
} as const

export const RouteNames = {
    [Setting.KaosCordPlugins]: 'Plugins do KaosCord',
    [Setting.KaosCordPluginsAdvanced]: 'Plugins do KaosCord: avançado',
    [Setting.KaosCordPluginsBrowse]: 'Explorar plugins',
    [Setting.KaosCordPluginsUpdates]: 'Atualizações de plugins',
} as const
