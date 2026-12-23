import { AlertActionCreators } from '@kaoscord/discord/actions'
import {
    getInternalPluginMeta,
    getPluginDependencies,
    hasPluginStub,
    isPluginFailed,
    isPluginInternal,
    isPluginPendingReload,
    isPluginPendingUpdate,
    pList,
    runPluginLate,
} from '@kaoscord/plugins/_'
import { createElement } from 'react'
import { createReloadPrompt } from './reload-prompt'
import type { AnyPlugin } from '@kaoscord/plugins/_'

const ReloadAlertKey = 'plugins-require-reload'

function isStub(plugin: AnyPlugin) {
    const meta = getInternalPluginMeta(plugin)
    return isPluginInternal(meta) && hasPluginStub(meta)
}

const isStubWithUpdate = (plugin: AnyPlugin) =>
    isPluginPendingUpdate(plugin) && isStub(plugin)

export const needsReload = (plugin: AnyPlugin) =>
    !isPluginFailed(plugin) &&
    (isPluginPendingReload(plugin) || isStubWithUpdate(plugin))

async function show(ids: string[]) {
    const plugins = ids
        .map(id => pList.get(id))
        .filter(plugin => plugin !== undefined)
    const { default: PluginsRequireReloadAlert } = await import(
        '../components/PluginsRequireReloadAlert'
    )
    AlertActionCreators.openAlert(
        ReloadAlertKey,
        createElement(PluginsRequireReloadAlert, { plugins }),
    )
}

export const reloadPrompt = createReloadPrompt({
    pending: () =>
        [...pList.values()]
            .filter(needsReload)
            .map(({ manifest }) => manifest.id),
    show: ids => void show(ids),
})

const withDependencies = (plugin: AnyPlugin) => [
    plugin,
    ...getPluginDependencies(plugin, false),
]

export async function startOrWaitForReload(plugin: AnyPlugin) {
    if (withDependencies(plugin).some(isStubWithUpdate)) return
    try {
        await runPluginLate(plugin)
    } catch (error) {
        if (!withDependencies(plugin).some(isPluginPendingReload)) throw error
    }
}
