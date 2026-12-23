import { lookupModule } from '@kaoscord/modules/finders'
import { withProps } from '@kaoscord/modules/finders/filters'
import { Linking } from 'react-native'
import { AdminApiError } from './api'
import { authorizeUrl, codeFromLocation } from './auth'
import type { AdminClient, LoginConfig } from './api'

interface OAuth2ModalProps {
    clientId: string
    scopes: string[]
    responseType: 'code'
    redirectUri: string
    callback(result: { location?: string | null } | undefined): void
}

interface OAuth2Module {
    openOAuth2Modal(props: OAuth2ModalProps): void
}

const PollEveryMs = 2000
const BrowserLoginMs = 10 * 60 * 1000

export function authorizeInApp(config: LoginConfig) {
    const [oauth] = lookupModule(withProps<OAuth2Module>('openOAuth2Modal'))
    if (typeof oauth?.openOAuth2Modal !== 'function') return null
    return new Promise<string | null>(resolve => {
        oauth.openOAuth2Modal({
            clientId: config.clientId,
            scopes: config.scopes,
            responseType: 'code',
            redirectUri: config.redirectUri,
            callback: result => resolve(codeFromLocation(result?.location)),
        })
    })
}

const wait = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, ms)
        signal.addEventListener(
            'abort',
            () => {
                clearTimeout(timer)
                reject(new Error('Login cancelado'))
            },
            { once: true },
        )
    })

export async function authorizeInBrowser(
    client: AdminClient,
    config: LoginConfig,
    signal: AbortSignal,
) {
    const { state, verifier } = await client.beginBrowserLogin()
    await Linking.openURL(authorizeUrl(config, state))
    const deadline = Date.now() + BrowserLoginMs
    while (Date.now() < deadline) {
        await wait(PollEveryMs, signal)
        try {
            if (await client.pollBrowserLogin(verifier)) return verifier
        } catch (error) {
            if (!(error instanceof AdminApiError && error.code === 'NETWORK'))
                throw error
        }
    }
    throw new Error('O login venceu. Tente de novo')
}
