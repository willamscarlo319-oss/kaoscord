import defer * as DiscordActions from '@kaoscord/discord/actions'
import defer * as DiscordCommonConstants from '@kaoscord/discord/common/constants'
import defer * as DiscordCommonFlux from '@kaoscord/discord/common/flux'
import defer * as DiscordCommonLogger from '@kaoscord/discord/common/logger'
import defer * as DiscordCommonTokens from '@kaoscord/discord/common/tokens'
import defer * as DiscordDesign from '@kaoscord/discord/design'
import defer * as DiscordFlux from '@kaoscord/discord/flux'
import defer * as DiscordModulesMainTabsV2 from '@kaoscord/discord/modules/main_tabs_v2'
import defer * as DiscordNative from '@kaoscord/discord/native'
import defer * as DiscordUtilsFinders from '@kaoscord/discord/utils/modules/finders'
import defer * as DiscordUtilsMetroSubscriptions from '@kaoscord/discord/utils/modules/metro/subscriptions'
import { defineLazyProperties } from '@kaoscord/utils/object'
import { withResolvedReads } from '@kaoscord/utils/proxy'
import { guardIndexInitialized } from '.'

export interface PreInitPluginApiDiscord {
    actions: PluginApiDiscord.Actions
    common: PreInitPluginApiDiscordCommon
    design: PluginApiDiscord.Design
    flux: PluginApiDiscord.Flux
    modules: PluginApiDiscord.Modules
    native: PluginApiDiscord.Native
    utils: PluginApiDiscord.Utils
}

export interface InitPluginApiDiscord extends PreInitPluginApiDiscord {
    common: InitPluginApiDiscordCommon
}

interface PreInitPluginApiDiscordCommon {
    appStartPerformance: typeof import('@kaoscord/discord/common/app-start-performance')
    importTracker: typeof import('@kaoscord/discord/common/import-tracker')
    utils: typeof import('@kaoscord/discord/common/utils')
    constants: unknown
    flux: unknown
    logger: unknown
    tokens: unknown
}

interface InitPluginApiDiscordCommon extends PreInitPluginApiDiscordCommon {
    constants: typeof import('@kaoscord/discord/common/constants')
    flux: typeof import('@kaoscord/discord/common/flux')
    logger: typeof import('@kaoscord/discord/common/logger')
    tokens: typeof import('@kaoscord/discord/common/tokens')
}

export type PluginApiDiscord = PreInitPluginApiDiscord | InitPluginApiDiscord

export namespace PluginApiDiscord {
    export type Actions = typeof import('@kaoscord/discord/actions')
    export type Common =
        | PreInitPluginApiDiscordCommon
        | InitPluginApiDiscordCommon
    export type Design = typeof import('@kaoscord/discord/design')
    export type Flux = typeof import('@kaoscord/discord/flux')
    export type Native = typeof import('@kaoscord/discord/native')

    export interface Utils {
        modules: {
            finders: typeof import('@kaoscord/discord/utils/modules/finders')
            metro: {
                subscriptions: typeof import('@kaoscord/discord/utils/modules/metro/subscriptions')
            }
        }
    }

    export interface Modules {
        mainTabsV2: typeof import('@kaoscord/discord/modules/main_tabs_v2')
        settings: typeof import('@kaoscord/discord/modules/settings') & {
            renderer: typeof import('@kaoscord/discord/modules/settings/renderer')
        }
    }
}

export const discord = defineLazyProperties(
    {
        common: defineLazyProperties(
            {
                appStartPerformance: require('@kaoscord/discord/common/app-start-performance'),
                importTracker: require('@kaoscord/discord/common/import-tracker'),
                utils: require('@kaoscord/discord/common/utils'),
            } as InitPluginApiDiscordCommon,
            {
                constants: () => {
                    guardIndexInitialized('Discord.common.constants')
                    return DiscordCommonConstants
                },
                flux: () => {
                    guardIndexInitialized('Discord.common.flux')
                    return DiscordCommonFlux
                },
                logger: () => {
                    guardIndexInitialized('Discord.common.logger')
                    return DiscordCommonLogger
                },
                tokens: () => {
                    guardIndexInitialized('Discord.common.tokens')
                    return DiscordCommonTokens
                },
            },
        ),
        modules: defineLazyProperties({} as PluginApiDiscord.Modules, {
            mainTabsV2: () => {
                return DiscordModulesMainTabsV2
            },
            settings: () => ({
                ...require('@kaoscord/discord/modules/settings'),
                renderer: require('@kaoscord/discord/modules/settings/renderer'),
            }),
        }),
        utils: {
            modules: {
                finders: DiscordUtilsFinders,
                metro: {
                    subscriptions: DiscordUtilsMetroSubscriptions,
                },
            },
        },
    } as PluginApiDiscord,
    {
        actions: () => {
            guardIndexInitialized('Discord.actions')
            return withResolvedReads(DiscordActions, {
                ActionSheetActionCreatorsModuleId: 'ActionSheetActionCreators',
                AlertActionCreatorsModuleId: 'AlertActionCreators',
                ToastActionCreatorsModuleId: 'ToastActionCreators',
            })
        },
        flux: () => {
            return DiscordFlux
        },
        design: () => {
            guardIndexInitialized('Discord.design')
            return DiscordDesign
        },
        native: () => {
            return DiscordNative
        },
    },
)
