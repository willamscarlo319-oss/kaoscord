import {
    disablePluginInActiveSlot,
    enablePluginInActiveSlot,
    getLinkedOptionalDependents,
    getMissingPluginDependencies,
    getPluginDependencies,
    getPluginDependents,
    getRelinkableDependents,
    getUnusedPluginDependencies,
    isPluginEnabledInActiveSlot,
    runPluginLate,
    stopPlugin,
} from '@kaoscord/plugins/_'
import { noop } from '@kaoscord/utils/callback'
import {
    showErrorToast,
    showPluginHasDependenciesAlert,
    showPluginHasDependentsAlert,
    showPluginMissingDependenciesAlert,
    showPluginRelinkAlert,
    showPluginUnusedDependenciesAlert,
} from './alerts'
import { pluginToggles } from './busy'
import { reloadPrompt, startOrWaitForReload } from './reload'
import { installPlugins } from './repos'
import { messageOf } from './strings'
import type { AnyPlugin } from '@kaoscord/plugins/_'

export async function handleEnablePlugin(plugin: AnyPlugin) {
    const missing = getMissingPluginDependencies(plugin)
    if (missing.length) {
        const deps = missing.map(id => ({
            id,
            range: plugin.manifest.dependencies?.[id]?.version ?? '*',
        }))

        showPluginMissingDependenciesAlert(plugin, deps, () => {
            installPlugins(missing)
                .then(async installed => {
                    if (installed) await handleEnablePlugin(plugin)
                })
                .catch(e => showErrorToast(messageOf(e), 'INSTALL_ERROR'))
        })
        return
    }

    const dependencies = getPluginDependencies(plugin)
    const disabledDeps = dependencies.filter(
        dep => !isPluginEnabledInActiveSlot(dep),
    )

    const action = () =>
        reloadPrompt.hold(() => pluginToggles.run(plugin.manifest.id, enable))

    async function enable() {
        try {
            await enablePluginInActiveSlot(plugin, true)
        } catch (e) {
            showErrorToast(messageOf(e), 'ENABLE_ERROR')
            return
        }

        try {
            await startOrWaitForReload(plugin)
        } catch (e) {
            showErrorToast(messageOf(e), 'START_ERROR')
        }

        const relinkable = getRelinkableDependents(plugin)
        if (relinkable.length)
            showPluginRelinkAlert(plugin, relinkable, async restart => {
                await Promise.all(
                    relinkable
                        .filter(dep => restart.has(dep.manifest.id))
                        .map(dep =>
                            stopPlugin(dep)
                                .then(() => runPluginLate(dep))
                                .catch(noop),
                        ),
                )
            })
    }

    if (disabledDeps.length)
        showPluginHasDependenciesAlert(plugin, disabledDeps, action)
    else await action()
}

export async function handleDisablePlugin(plugin: AnyPlugin) {
    const optionals = getLinkedOptionalDependents(plugin)
    const required = getPluginDependents(plugin)

    const action = (keepRunning: Set<string>) =>
        reloadPrompt.hold(() =>
            pluginToggles.run(plugin.manifest.id, () => disable(keepRunning)),
        )

    const disable = async (keepRunning: Set<string>) => {
        await disablePluginInActiveSlot(plugin)

        await Promise.all(
            optionals.map(dep => {
                if (!keepRunning.has(dep.manifest.id))
                    return disablePluginInActiveSlot(dep).catch(noop)

                return runPluginLate(dep).catch(noop)
            }),
        )

        const unused = getUnusedPluginDependencies(plugin)
        if (unused.length)
            showPluginUnusedDependenciesAlert(plugin, unused, async disable => {
                for (const dep of unused)
                    if (
                        disable.has(dep.manifest.id) &&
                        isPluginEnabledInActiveSlot(dep) &&
                        !getPluginDependents(dep, true).some(
                            isPluginEnabledInActiveSlot,
                        )
                    )
                        await disablePluginInActiveSlot(dep).catch(noop)
            })
    }

    const enabledRequired = required.filter(isPluginEnabledInActiveSlot)

    if (enabledRequired.length || optionals.length)
        showPluginHasDependentsAlert(plugin, enabledRequired, optionals, action)
    else await action(new Set())
}
