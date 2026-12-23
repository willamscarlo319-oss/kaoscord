import { registerInternalPlugin } from '@kaoscord/plugins/_'
import {
    installAndStartPlugins,
    isInstalledAndEnabled,
} from '../settings.plugins/utils/install'
import { installDefaults } from './defaults'
import manifest from './manifest.json'

interface Storage {
    installed?: boolean
}

registerInternalPlugin<{ jsonStorage: Storage }>(manifest, {
    jsonStorage: {
        load: true,
        default: {},
    },
    async start(api) {
        const settings = await api.jsonStorage.get()
        const result = await installDefaults({
            done: () => settings.installed === true,
            markDone: () => {
                api.jsonStorage.set({ installed: true }).catch(() => {})
            },
            isInstalled: isInstalledAndEnabled,
            install: installAndStartPlugins,
        })

        if (result === 'failed')
            api.logger.warn('Não foi possível baixar as cores e as fontes')
    },
})
