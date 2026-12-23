import type { DiscordModules } from '.'

declare module '@kaoscord/plugins/types' {
    export interface InitPluginApi<O extends PluginApiExtensionsOptions> {
        logger: DiscordModules.Logger
    }
}
