import { ToastActionCreators } from '@kaoscord/discord/actions'
import { Dispatcher } from '@kaoscord/discord/common/flux'
import { onSettingsModulesLoaded } from '@kaoscord/discord/modules/settings'
import { registerInternalPlugin } from '@kaoscord/plugins/_'
import { lookupGeneratedIconComponent } from '@kaoscord/utils/discord'
import { fetchAllNotices } from './api'
import { RefreshInterval, ToastKey } from './constants'
import { installFakeDm } from './dm'
import { instance } from './instance'
import manifest from './manifest.json'
import { createNoticesState } from './state'
import type { StoredNotices } from './state'

const DefaultStorage: StoredNotices = {
    notices: [],
    lastReadId: 0,
    hiddenUpTo: 0,
    seeded: false,
}

function announce(count: number) {
    ToastActionCreators.open(ToastKey, {
        text:
            count === 1
                ? 'Novo aviso do KaosCord'
                : `${count} novos avisos do KaosCord`,
        icon: lookupGeneratedIconComponent('AnnouncementsIcon'),
    })
}

function restore(stored: Partial<StoredNotices> | undefined): StoredNotices {
    return {
        notices: Array.isArray(stored?.notices) ? stored.notices : [],
        lastReadId: stored?.lastReadId ?? 0,
        hiddenUpTo: stored?.hiddenUpTo ?? 0,
        seeded: stored?.seeded ?? false,
    }
}

registerInternalPlugin<{ jsonStorage: StoredNotices }>(manifest, {
    jsonStorage: { load: true, default: DefaultStorage },
    async start({ jsonStorage, cleanup, logger }) {
        const state = createNoticesState(
            restore(await jsonStorage.get()),
            next => void jsonStorage.set(next, true),
        )
        instance.state = state
        cleanup(() => {
            instance.state = undefined
        })

        let syncing = false
        const sync = async () => {
            if (syncing) return
            syncing = true
            try {
                const fresh = state.replace(await fetchAllNotices())
                if (fresh.length) announce(fresh.length)
            } catch (error) {
                logger.warn('Falha ao buscar os avisos do KaosCord', error)
            } finally {
                syncing = false
            }
        }

        const connected = () => void sync()
        const timer = setInterval(connected, RefreshInterval)
        Dispatcher.subscribe('CONNECTION_OPEN', connected)
        cleanup(() => {
            clearInterval(timer)
            Dispatcher.unsubscribe('CONNECTION_OPEN', connected)
        })

        cleanup(installFakeDm(state))
        void sync()

        cleanup(
            onSettingsModulesLoaded(() => {
                // @as-require
                import('./register')
            }),
        )
    },
})
