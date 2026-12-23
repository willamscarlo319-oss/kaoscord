import {
    enablePluginInActiveSlot,
    isPluginEnabledInActiveSlot,
    pList,
    resyncPluginSources,
} from '@kaoscord/plugins/_'
import {
    installFromRepo,
    planInstall,
    refreshAllRepos,
} from '@kaoscord/plugins/_/repositories'
import { sleep } from '@kaoscord/utils/promise'
import { isRetryable } from '../../settings.themes/update'
import { installAndStart } from './install-flow'
import { reloadPrompt, startOrWaitForReload } from './reload'

const WaitStep = 100
const WaitLimit = 10_000

async function waitForPlugin(id: string) {
    for (let waited = 0; waited < WaitLimit; waited += WaitStep) {
        const plugin = pList.get(id)
        if (plugin) return plugin
        await sleep(WaitStep)
    }
    throw new Error(`O plugin ${id} não apareceu depois de instalado`)
}

export function isInstalledAndEnabled(id: string) {
    const plugin = pList.get(id)
    return Boolean(plugin && isPluginEnabledInActiveSlot(plugin))
}

export function installAndStartPlugins(ids: string[]) {
    return reloadPrompt.hold(() =>
        installAndStart(ids, {
            get: id => pList.get(id),
            plan: id => planInstall(id, { skipMissingOptionals: true }),
            install: plan =>
                installFromRepo(plan as Parameters<typeof installFromRepo>[0]),
            refresh: refreshAllRepos,
            isRetryable,
            resync: resyncPluginSources,
            waitFor: waitForPlugin,
            isEnabled: isPluginEnabledInActiveSlot,
            enable: plugin => enablePluginInActiveSlot(plugin, true),
            start: startOrWaitForReload,
        }),
    )
}
