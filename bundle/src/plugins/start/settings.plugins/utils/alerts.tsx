import {
    AlertActionCreators,
    ToastActionCreators,
} from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { RootNavigationRef } from '@kaoscord/discord/modules/main_tabs_v2'
import {
    deleteStorageForPlugin,
    getPluginDependents,
    isPluginEnabledInActiveSlot,
    isPluginStarted,
    uninstallExternalPlugin,
} from '@kaoscord/plugins/_'
import { getErrorStack } from '@kaoscord/utils/error'
import { deleteJsonStorageForPlugin } from '~plugins/preinit/api/json-storage'
import PluginClearDataConfirmationAlert from '../components/PluginClearDataConfirmationAlert'
import PluginDependentsChoiceAlert from '../components/PluginDependentsChoiceAlert'
import PluginHasDependenciesAlert from '../components/PluginHasDependenciesAlert'
import PluginMissingDependenciesAlert from '../components/PluginMissingDependenciesAlert'
import PluginUninstallConfirmationAlert from '../components/PluginUninstallConfirmationAlert'
import RepoRemoveConfirmationAlert from '../components/RepoRemoveConfirmationAlert'
import { openSettingsRoute } from './navigation'
import type { AnyPlugin } from '@kaoscord/plugins/_'
import type { Repo } from '@kaoscord/plugins/_/repositories'
import type { NavigationLike } from './navigation'

const { Text } = Design

export function showPluginClearDataConfirmation(
    plugin: AnyPlugin,
    callback: () => void,
) {
    const KEY = 'plugin-clear-data-confirmation'

    async function action() {
        try {
            await deleteStorageForPlugin(plugin)
            await deleteJsonStorageForPlugin(plugin)
        } catch (e) {
            alert(getErrorStack(e))
        }
        callback()
    }

    AlertActionCreators.openAlert(
        KEY,
        <PluginClearDataConfirmationAlert plugin={plugin} action={action} />,
    )
}

export function showPluginUninstallConfirmation(
    plugin: AnyPlugin,
    callback: () => void,
) {
    const KEY = 'plugin-uninstall-confirmation'

    async function action() {
        await uninstallExternalPlugin(plugin)
        callback()
    }

    AlertActionCreators.openAlert(
        KEY,
        <PluginUninstallConfirmationAlert
            plugin={plugin}
            dependencies={getCascadeDisabledDependents(plugin)}
            action={action}
        />,
    )
}

function getCascadeDisabledDependents(plugin: AnyPlugin) {
    const disabled = new Set<AnyPlugin>()
    if (!isPluginEnabledInActiveSlot(plugin)) return []

    const visit = (p: AnyPlugin) => {
        for (const dep of getPluginDependents(p))
            if (!disabled.has(dep) && isPluginEnabledInActiveSlot(dep)) {
                disabled.add(dep)
                visit(dep)
            }
    }

    visit(plugin)
    return [...disabled]
}

export function openPluginSettings(plugin: AnyPlugin) {
    if (!plugin.SettingsComponent || !isPluginStarted(plugin)) return

    openSettingsRoute(
        RootNavigationRef.getRootNavigationRef() as NavigationLike,
        plugin.manifest.id,
    )
}

export function showPluginHasDependenciesAlert(
    plugin: AnyPlugin,
    dependencies: AnyPlugin[],
    action: () => Promise<void>,
) {
    AlertActionCreators.openAlert(
        'plugin-has-dependencies',
        <PluginHasDependenciesAlert
            plugin={plugin}
            dependencies={dependencies}
            action={action}
        />,
    )
}

export function showPluginMissingDependenciesAlert(
    plugin: AnyPlugin,
    dependencies: { id: string; range: string }[],
    action: () => unknown,
) {
    AlertActionCreators.openAlert(
        'plugin-missing-dependencies',
        <PluginMissingDependenciesAlert
            plugin={plugin}
            dependencies={dependencies}
            action={action}
        />,
    )
}

export function showRemoveRepoConfirmation(
    repo: Repo,
    callback: () => Promise<void> | void,
) {
    const KEY = 'repo-remove-confirmation'

    async function action() {
        await callback()
    }

    AlertActionCreators.openAlert(
        KEY,
        <RepoRemoveConfirmationAlert repo={repo} action={action} />,
    )
}

export function showPluginHasDependentsAlert(
    plugin: AnyPlugin,
    required: AnyPlugin[],
    optional: AnyPlugin[],
    action: (keepRunning: Set<string>) => Promise<void>,
) {
    AlertActionCreators.openAlert(
        'plugin-has-dependents',
        <PluginDependentsChoiceAlert
            title="Plugin em uso"
            content={
                <Text color="text-default">
                    Outros plugins estão usando{' '}
                    <Text variant="text-md/semibold" color="text-default">
                        {plugin.manifest.name}
                    </Text>
                    .{'\n'}
                    {required.length > 0 &&
                        'Os plugins que precisam dele serão desativados. '}
                    {optional.length > 0 &&
                        'Escolha quais plugins devem continuar rodando. Eles serão reiniciados sem este plugin.'}
                </Text>
            }
            confirmText="Continuar"
            toggleLabel="Continuar rodando"
            locked={required}
            selectable={optional}
            action={action}
        />,
    )
}

export function showPluginUnusedDependenciesAlert(
    plugin: AnyPlugin,
    dependencies: AnyPlugin[],
    action: (disable: Set<string>) => Promise<void>,
) {
    AlertActionCreators.openAlert(
        'plugin-unused-dependencies',
        <PluginDependentsChoiceAlert
            title="Desativar plugins sem uso?"
            content={
                <Text color="text-default">
                    Estes plugins foram ativados para{' '}
                    <Text variant="text-md/semibold" color="text-default">
                        {plugin.manifest.name}
                    </Text>
                    , e nenhum outro plugin os usa agora. Escolha quais plugins
                    desativar.
                </Text>
            }
            confirmText="Desativar"
            cancelText="Manter todos"
            toggleLabel="Desativar"
            locked={[]}
            selectable={dependencies}
            action={action}
        />,
    )
}

export function showPluginRelinkAlert(
    plugin: AnyPlugin,
    dependents: AnyPlugin[],
    action: (restart: Set<string>) => Promise<void>,
) {
    AlertActionCreators.openAlert(
        'plugin-relink-dependents',
        <PluginDependentsChoiceAlert
            title="Reiniciar plugins para ganhar recursos?"
            content={
                <Text color="text-default">
                    Estes plugins foram iniciados enquanto{' '}
                    <Text variant="text-md/semibold" color="text-default">
                        {plugin.manifest.name}
                    </Text>{' '}
                    estava indisponível. Você pode ganhar novos recursos se
                    reiniciá-los agora.
                </Text>
            }
            confirmText="Reiniciar"
            cancelText="Não, obrigado"
            confirmVariant="primary"
            toggleLabel="Reiniciar"
            locked={[]}
            selectable={dependents}
            action={action}
        />,
    )
}

export function showErrorToast(message: string, key: string) {
    ToastActionCreators.open(`KAOSCORD_PLUGINS_ERROR:${key}`, {
        text: message,
        variant: 'critical',
    })
}
