import { describe, expect, test } from 'vitest'
import { authorizeUrl, codeFromLocation } from './auth'

describe('codeFromLocation', () => {
    test('lê o código do endereço de retorno', () => {
        expect(
            codeFromLocation(
                'https://kaoscord.squareweb.app/auth/discord/callback?code=abc%2Fd&state=x',
            ),
        ).toBe('abc/d')
    })

    test('autorização recusada ou endereço sem código', () => {
        expect(
            codeFromLocation(
                'https://kaoscord.squareweb.app/auth/discord/callback?error=access_denied',
            ),
        ).toBeNull()
        expect(codeFromLocation(undefined)).toBeNull()
        expect(codeFromLocation('https://x.test/?mycode=1')).toBeNull()
    })
})

describe('authorizeUrl', () => {
    test('monta o link do Discord com o estado', () => {
        expect(
            authorizeUrl(
                {
                    clientId: '999',
                    redirectUri: 'https://api.test/auth/discord/callback',
                    scopes: ['identify'],
                    authorizeUrl: 'https://discord.com/oauth2/authorize',
                },
                'estado',
            ),
        ).toBe(
            'https://discord.com/oauth2/authorize?client_id=999&response_type=code&redirect_uri=https%3A%2F%2Fapi.test%2Fauth%2Fdiscord%2Fcallback&scope=identify&state=estado',
        )
    })
})
