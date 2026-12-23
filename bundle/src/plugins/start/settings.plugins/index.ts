import { ToastActionCreators } from '@kaoscord/discord/actions'
import { onSettingsModulesLoaded } from '@kaoscord/discord/modules/settings'
import { NetInfo } from '@kaoscord/externals/react-native-community'
import { JsonStorageUpdateMode } from '@kaoscord/json-storage'
import { pList, registerInternalPlugin } from '@kaoscord/plugins/_'
import {
    listRepoPlugins,
    listRepos,
    refreshAllRepos,
    updateAllPlugins,
} from '@kaoscord/plugins/_/repositories'
import { createElement } from 'react'
import { claimPlugins } from './claims'
import defer * as NavigatorHeaderWithIconModule from './components/NavigatorHeaderWithIcon'
import defer * as PluginIconModule from './components/PluginIcon'
import manifest from './manifest.json'
import { addDefaultRepoIfNeeded } from './repos'
import defer * as BrowseScreen from './screens/KaosCordPluginsBrowseSettingScreen'
import defer * as PluginsScreen from './screens/KaosCordPluginsSettingScreen'
import { openPluginSettings } from './utils/alerts'
import { autoUpdateDue, updatedText } from './utils/auto-update'
import { availablePlugins } from './utils/available'
import { installAndStartPlugins } from './utils/install'
import { initKnownSettings } from './utils/knownSettings'
import { initPreferences } from './utils/preferences'
import { showPluginOptionsActionSheet } from './utils/sheets'
import type { JsonStorage } from '@kaoscord/json-storage'
import type { PluginApi } from '@kaoscord/plugins/types'
import type {
    BrowsePageProps,
    PluginSettingsComponents,
    PluginsPageProps,
} from './api'
import type { PluginLanguage } from './utils/language'

export interface Storage {
    autoUpdate: boolean
    skipUpdatesOnExpensiveNetwork?: boolean
    lastUpdateCheck?: number
    lastUpdateAttempt?: number
    defaultRepoRestored?: boolean
    pluginsWithSettings?: string[]
    language?: PluginLanguage
    seenPlugins?: string[]
}

const AUTO_UPDATE_CHECK_DELAY = 10_000
const AUTO_UPDATE_POLL = 15 * 60 * 1000

registerInternalPlugin<{ jsonStorage: Storage }>(manifest, {
    jsonStorage: {
        load: true,
        default: {
            autoUpdate: true,
        },
    },
    async start(api_) {
        api = api_

        api.decorate(plugin => {
            plugin.api.pluginSettings = {
                showPluginOptionsSheet(id) {
                    const target = pList.get(id)
                    if (!target) throw new Error(`Plugin not installed: ${id}`)
                    showPluginOptionsActionSheet(target)
                },
                hasPluginSettings(id) {
                    const target = pList.get(id)
                    if (!target) return false

                    return Boolean(target.SettingsComponent)
                },
                openPluginSettings(id) {
                    if (!this.hasPluginSettings(id))
                        throw new Error(
                            `Plugin not installed or has no settings: ${id}`,
                        )

                    openPluginSettings(pList.get(id)!)
                },
                claimPlugins(match) {
                    const unclaim = claimPlugins(match)
                    plugin.api.cleanup(unclaim)
                    return unclaim
                },
                PluginsPage,
                BrowsePage,
                components,
                async listAvailable(match) {
                    await refreshAllRepos().catch(() => {})
                    const repos = (await listRepos()).filter(
                        repo => repo.enabled,
                    )
                    const listings = await Promise.all(
                        repos.map(repo =>
                            listRepoPlugins(repo.url).catch(() => []),
                        ),
                    )
                    return availablePlugins(
                        listings,
                        id => pList.has(id),
                        match,
                    )
                },
                installAndStart: id => installAndStartPlugins([id]),
            }
        })

        // @as-require
        import('./plugins')

        onSettingsModulesLoaded(() => {
            // @as-require
            import('./register')
        })

        const settings = await api.jsonStorage.get()
        initKnownSettings(settings.pluginsWithSettings ?? [], ids => {
            void api.jsonStorage.set({ pluginsWithSettings: ids })
        })
        initPreferences(settings, change => {
            void api.jsonStorage.set(change)
        })
        autoUpdateService(settings)
        defaultRepoRestoreService(settings, api.jsonStorage)
    },
})

function autoUpdateService(settings: Storage) {
    let running = false

    const live = () => (api.jsonStorage.cache ?? settings) as Storage

    const check = async () => {
        if (running || !autoUpdateDue(live(), Date.now())) return
        running = true
        try {
            if (live().skipUpdatesOnExpensiveNetwork) {
                const { details } = await NetInfo.fetch()
                if (details?.isConnectionExpensive) return
            }

            await api.jsonStorage.set({ lastUpdateAttempt: Date.now() })
            const { errors } = await refreshAllRepos()
            const result = await updateAllPlugins()

            if (!errors.length)
                await api.jsonStorage.set({ lastUpdateCheck: Date.now() })

            const text = updatedText(
                [...result.installed, ...result.pending],
                id => pList.get(id)?.manifest.name ?? id,
            )
            if (text)
                ToastActionCreators.open('KAOSCORD_PLUGINS_AUTO_UPDATED', {
                    text: result.pending.length
                        ? `${text}. Vale na próxima vez que o app abrir`
                        : text,
                    variant: 'success',
                })
        } catch (e) {
            ToastActionCreators.open('KAOSCORD_PLUGIN_UPDATE_CHECK_FAILED', {
                text: 'Não foi possível procurar atualizações de plugins',
                variant: 'critical',
            })

            api.logger.warn('Failed to check for plugin updates', e)
        } finally {
            running = false
        }
    }

    const first = setTimeout(check, AUTO_UPDATE_CHECK_DELAY)
    const timer = setInterval(check, AUTO_UPDATE_POLL)
    api.cleanup(() => {
        clearTimeout(first)
        clearInterval(timer)
    })
}

function defaultRepoRestoreService(
    settings: Storage,
    storage: JsonStorage<Storage>,
) {
    if (!settings.defaultRepoRestored) addDefaultRepoIfNeeded()
    storage.subscribe((update, mode) => {
        if (mode === JsonStorageUpdateMode.Load && !update.defaultRepoRestored)
            addDefaultRepoIfNeeded()
    })
}

function PluginsPage(props: PluginsPageProps) {
    return createElement(PluginsScreen.PluginsPage, props)
}

function BrowsePage(props: BrowsePageProps) {
    return createElement(BrowseScreen.BrowsePage, props)
}

const components: PluginSettingsComponents = {
    PluginIcon: props => createElement(PluginIconModule.PluginIcon, props),
    NavigatorHeaderWithIcon: props =>
        createElement(NavigatorHeaderWithIconModule.default, props),
}

export let api: PluginApi<{ jsonStorage: Storage }>
