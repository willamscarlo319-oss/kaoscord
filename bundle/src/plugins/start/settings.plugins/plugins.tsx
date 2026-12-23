import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import {
    AlertActionCreators,
    ToastActionCreators,
} from '@kaoscord/discord/actions'
import { RootNavigationRef } from '@kaoscord/discord/modules/main_tabs_v2'
import {
    refreshSettings,
    registerSettingsItem,
} from '@kaoscord/discord/modules/settings'
import {
    isPluginFailed,
    isPluginStarted,
    pEmitter,
    pList,
} from '@kaoscord/plugins/_'
import { remountApp } from '@kaoscord/react/native'
import { lookupGeneratedIconComponent } from '@kaoscord/utils/discord'
import { useLayoutEffect } from 'react'
import { Setting } from '../settings/constants'
import defer * as NavigatorHeaderWithIcon from './components/NavigatorHeaderWithIcon'
import { PluginFileInstallConfirmAlert } from './components/PluginInstallConfirmAlert'
import PluginInstallFailedAlert from './components/PluginInstallFailedAlert'
import PluginsFailedToStartAlert from './components/PluginsFailedToStartAlert'
import { forgetSettings, rememberSettings } from './utils/knownSettings'
import { isInSettings } from './utils/navigation'
import { needsReload, reloadPrompt } from './utils/reload'
import { createRemountScheduler } from './utils/remount'
import type { ReactNavigationParamList } from '@kaoscord/externals/react-navigation'
import type { AnyPlugin } from '@kaoscord/plugins/_'
import type { PluginApi } from '@kaoscord/plugins/types'
import type { StackScreenProps } from '@react-navigation/stack'
import type { NavigationLike } from './utils/navigation'

const PluginsFailedToStartAlertKey = 'plugins-failed-to-start'

const registeredSettings = new Set<string>()

function registerPluginSettings(plugin: AnyPlugin) {
    const { id, icon, name } = plugin.manifest
    const api = plugin.api as PluginApi<any> | undefined
    const Component = plugin.SettingsComponent
    if (Component) rememberSettings(id)
    if (!isPluginStarted(plugin) || !api || !Component) return
    const Settings = Component
    const settingsApi = api
    if (registeredSettings.has(id)) return

    function PluginSettings({
        navigation,
    }: StackScreenProps<ReactNavigationParamList>) {
        // biome-ignore lint/correctness/useExhaustiveDependencies: We only want to set options once
        useLayoutEffect(() => {
            if (icon)
                navigation.setOptions({
                    headerTitle: () => (
                        <NavigatorHeaderWithIcon.default
                            title={name}
                            icon={icon}
                        />
                    ),
                })
            else navigation.setOptions({ title: name })
        }, [])

        return <Settings api={settingsApi} />
    }

    const unregister = registerSettingsItem(id, {
        parent: Setting.KaosCord,
        type: 'route',
        IconComponent: icon
            ? () => <TableRowAssetIcon name={icon} />
            : undefined,
        useTitle: () => name,
        screen: {
            route: id,
            getComponent: () => PluginSettings,
        },
    })
    registeredSettings.add(id)

    api.cleanup(() => {
        registeredSettings.delete(id)
        unregister()
        refreshSettings()
    })

    refreshSettings()
}

pEmitter.on('statusUpdate', registerPluginSettings)

const remount = createRemountScheduler(remountApp)

function followSettingsScreen() {
    const navigation = RootNavigationRef.getRootNavigationRef() as
        | (NavigationLike & {
              addListener(event: 'state', listener: () => void): unknown
          })
        | undefined
    if (!navigation) return

    const update = () => remount.setInSettings(isInSettings(navigation))
    navigation.addListener('state', update)
    if (navigation.isReady()) update()
}

try {
    followSettingsScreen()
} catch {}

pEmitter.on('liveChange', () => remount.request())

for (const plugin of pList.values()) registerPluginSettings(plugin)

function showErrorAlertIfNeeded() {
    const plugins = [...pList.values()].filter(plugin => isPluginFailed(plugin))

    if (!plugins.length) return

    AlertActionCreators.dismissAlert(PluginsFailedToStartAlertKey)
    AlertActionCreators.openAlert(
        PluginsFailedToStartAlertKey,
        <PluginsFailedToStartAlert plugins={plugins} />,
    )
}

const alertedFailures = new Set<string>()

pEmitter.on('unregister', plugin => {
    const { id } = plugin.manifest
    setTimeout(() => {
        if (!pList.has(id)) forgetSettings(id)
    })
})

pEmitter.on('stateUpdate', plugin => {
    if (needsReload(plugin)) reloadPrompt.request()

    const { id } = plugin.manifest
    if (!isPluginFailed(plugin)) alertedFailures.delete(id)
    else if (!alertedFailures.has(id)) {
        alertedFailures.add(id)
        showErrorAlertIfNeeded()
    }
})

const pluginInstallToastKeyFor = (id: string) => `KAOSCORD_PLUGIN_INSTALL:${id}`
const PluginInstallFailedAlertKey = 'plugin-install-failed'
const PluginInstallConfirmAlertKey = 'plugin-install-confirm'

pEmitter.on('installReady', prompt => {
    AlertActionCreators.dismissAlert(PluginInstallConfirmAlertKey)
    AlertActionCreators.openAlert(
        PluginInstallConfirmAlertKey,
        <PluginFileInstallConfirmAlert prompt={prompt} />,
    )
})

pEmitter.on('install', result => {
    if (result.error !== false) {
        AlertActionCreators.dismissAlert(PluginInstallFailedAlertKey)
        AlertActionCreators.openAlert(
            PluginInstallFailedAlertKey,
            <PluginInstallFailedAlert error={result.error} />,
        )
        return
    }

    if (result.pending) {
        showInstallToast(
            `${pList.get(result.id)?.manifest.name || result.id} ${result.version} atualizado. Recarregue para aplicar`,
            result.id,
        )
        return
    }

    showInstallToast(
        result.updated
            ? `${result.manifest.name} atualizado`
            : `${result.manifest.name} instalado`,
        result.manifest.id,
    )
})

const CircleCheckIcon = lookupGeneratedIconComponent(
    'CircleCheckIcon',
    'CircleCheckIcon-secondary',
    'CircleCheckIcon-primary',
)

function showInstallToast(text: string, id: string) {
    ToastActionCreators.open(pluginInstallToastKeyFor(id), {
        text,
        icon: CircleCheckIcon,
    })
}

showErrorAlertIfNeeded()
reloadPrompt.request()
