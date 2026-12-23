import { ToastActionCreators } from '@kaoscord/discord/actions'
import { registerInternalPlugin } from '@kaoscord/plugins/_'
import { refreshAllRepos, updatePlugins } from '@kaoscord/plugins/_/repositories'
import { sleep } from '@kaoscord/utils/promise'
import apiManifest from '../../preinit/api.themes/manifest.json'
import { reloadPrompt } from '../settings.plugins/utils/reload'
import { messageOf } from '../settings.plugins/utils/strings'
import manifest from './manifest.json'
import { updateWithRetries } from './update'

registerInternalPlugin(manifest, {
    start({ plugin }) {
        ToastActionCreators.open('KAOSCORD_THEMES_STUB_UPDATE', {
            text: 'Baixando e instalando os plugins de temas...',
        })

        const update = () =>
            updateWithRetries([manifest.id, apiManifest.id], {
                update: ids => updatePlugins(ids),
                refresh: refreshAllRepos,
                wait: sleep,
            })

        reloadPrompt.hold(update).then(result => {
            if (!result.errors.length) return

            ToastActionCreators.open('KAOSCORD_THEMES_STUB_UPDATE_ERRORS', {
                text: `Erro ao atualizar os plugins: ${result.errors
                    .map(e => `${e.id}: ${messageOf(e.error)}`)
                    .join('\n')}`,
                variant: 'critical',
            })

            for (const error of result.errors) {
                plugin.reportError(
                    new Error(`Falha ao atualizar o plugin ${error.id}`, {
                        cause: error.error,
                    }),
                )
            }
        })
    },
})
