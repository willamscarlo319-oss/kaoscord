import type { LoginConfig } from './api'

export function codeFromLocation(location: string | null | undefined) {
    const match = location?.match(/[?&]code=([^&#]+)/)
    if (!match) return null
    try {
        return decodeURIComponent(match[1]!)
    } catch {
        return null
    }
}

export const authorizeUrl = (config: LoginConfig, state: string) =>
    `${config.authorizeUrl}?client_id=${encodeURIComponent(config.clientId)}&response_type=code&redirect_uri=${encodeURIComponent(config.redirectUri)}&scope=${encodeURIComponent(config.scopes.join(' '))}&state=${encodeURIComponent(state)}`
