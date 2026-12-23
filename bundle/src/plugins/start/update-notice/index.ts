import { AlertActionCreators } from '@kaoscord/discord/actions'
import { ClientInfoModule } from '@kaoscord/discord/native'
import { openManager } from '@kaoscord/modules/native/app'
import { registerInternalPlugin } from '@kaoscord/plugins/_'
import { createElement } from 'react'
import { Linking } from 'react-native'
import manifest from './manifest.json'
import { noticeDue, parseLatest, updatesOf } from './versions'
import type { Latest, Snooze } from './versions'

interface Storage {
    snooze?: Snooze
}

const AlertKey = 'kaoscord-update-notice'
const FirstCheckDelay = 15_000
const CheckInterval = 6 * 60 * 60 * 1000
const FetchTimeout = 15_000
const ManagerReleases =
    'https://github.com/KaosCord/kaoscord-manager/releases/latest'

const repoPath = () =>
    new URL(__BUILD_SOURCE_REPOSITORY_URL__).pathname.replace(/^\/|\/$/g, '')

function mirrorLatestUrl() {
    const [owner, name] = repoPath().split('/')
    return `https://${owner!.toLowerCase()}.github.io/${name}/releases/latest.json`
}

function discordVersion() {
    try {
        return ClientInfoModule.getConstants().Version
    } catch {
        return ''
    }
}

async function fetchWithTimeout(url: string, init?: RequestInit) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FetchTimeout)
    try {
        return await fetch(url, { ...init, signal: controller.signal })
    } finally {
        clearTimeout(timer)
    }
}

async function fetchLatest(): Promise<Latest | null> {
    try {
        const res = await fetchWithTimeout(
            `${mirrorLatestUrl()}?t=${Date.now()}`,
        )
        if (res.ok) {
            const latest = parseLatest(await res.text())
            if (latest) return latest
        }
    } catch {}

    try {
        const res = await fetchWithTimeout(
            `https://github.com/${repoPath()}/releases/latest`,
            { method: 'HEAD' },
        )
        const tag = res.url.match(/\/releases\/tag\/([^/?#]+)/)?.[1]
        return tag ? parseLatest(JSON.stringify({ tag })) : null
    } catch {
        return null
    }
}

registerInternalPlugin<{ jsonStorage: Storage }>(manifest, {
    jsonStorage: { load: true, default: {} },
    start(api) {
        let checking = false

        const check = async () => {
            if (checking) return
            checking = true
            try {
                const latest = await fetchLatest()
                if (!latest) return

                const updates = updatesOf(latest, {
                    kaoscord: __BUILD_VERSION__,
                    discord: discordVersion(),
                })
                if (!updates.length) return

                const key = `${latest.tag}|${latest.discord ?? ''}`
                const { snooze } = await api.jsonStorage.get()
                if (!noticeDue(snooze, key, Date.now())) return

                const later = () =>
                    void api.jsonStorage.set({
                        snooze: { version: key, at: Date.now() },
                    })
                later()

                const { default: UpdateAlert } = await import('./UpdateAlert')
                AlertActionCreators.dismissAlert(AlertKey)
                AlertActionCreators.openAlert(
                    AlertKey,
                    createElement(UpdateAlert, {
                        updates,
                        onOpenManager: () => {
                            if (!openManager())
                                Linking.openURL(ManagerReleases).catch(() => {})
                        },
                        onLater: later,
                    }),
                )
            } catch (e) {
                api.logger.warn('Failed to check for a new version', e)
            } finally {
                checking = false
            }
        }

        const first = setTimeout(check, FirstCheckDelay)
        const timer = setInterval(check, CheckInterval)
        api.cleanup(() => {
            clearTimeout(first)
            clearInterval(timer)
        })
    },
})
