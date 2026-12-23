import { Dispatcher } from '@kaoscord/discord/common/flux'
import { Stores } from '@kaoscord/discord/flux'
import {
    isSettingsModulesLoaded,
    onSettingsModulesLoaded,
    refreshSettings,
} from '@kaoscord/discord/modules/settings'
import { ClientInfoModule } from '@kaoscord/discord/native'
import { registerInternalPlugin } from '@kaoscord/plugins/_'
import { createAccountWatcher } from './account'
import { client, instance } from './instance'
import manifest from './manifest.json'
import { createAdminState } from './state'
import type { CurrentUser } from './account'
import type { Session } from './api'

interface Storage {
    sessions: Record<string, Session>
    staff?: string[]
}

type UserStore = { getCurrentUser(): CurrentUser | undefined | null }

function discordVersion() {
    try {
        return ClientInfoModule.getConstants().Version
    } catch {
        return undefined
    }
}

registerInternalPlugin<{ jsonStorage: Storage }>(manifest, {
    jsonStorage: { load: true, default: { sessions: {} } },
    async start({ jsonStorage, cleanup }) {
        const saved = await jsonStorage.get()
        let stored: Storage = {
            sessions: saved.sessions ?? {},
            staff: Array.isArray(saved.staff) ? saved.staff : [],
        }
        const store = (change: Partial<Storage>) => {
            stored = { ...stored, ...change }
            void jsonStorage.set(stored, true)
        }
        const state = createAdminState({
            ...stored,
            save: sessions => store({ sessions }),
            saveStaff: staff => store({ staff }),
        })
        instance.state = state
        const watcher = createAccountWatcher({
            state,
            currentUser: () =>
                (
                    Stores.UserStore as unknown as UserStore | undefined
                )?.getCurrentUser(),
            report: ({ id, username }) =>
                client.reportUsage({
                    userId: id,
                    username,
                    version: __BUILD_VERSION__,
                    discordVersion: discordVersion(),
                }),
            endSession: ({ token }) =>
                void client
                    .panel(token)
                    .logout()
                    .catch(() => {}),
        })
        instance.watcher = watcher

        Dispatcher.subscribe('CONNECTION_OPEN', watcher.connected)
        Dispatcher.subscribe('LOGOUT', watcher.left)
        cleanup(() => {
            watcher.stop()
            Dispatcher.unsubscribe('CONNECTION_OPEN', watcher.connected)
            Dispatcher.unsubscribe('LOGOUT', watcher.left)
            instance.state = undefined
            instance.watcher = undefined
        })
        watcher.connected()

        const late = isSettingsModulesLoaded()
        onSettingsModulesLoaded(() => {
            // @as-require
            import('./register')
            if (late) refreshSettings()
        })
    },
})
