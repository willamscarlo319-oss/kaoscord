import { describe, expect, test, vi } from 'vitest'
import { AdminApiError, createAdminClient, RequestTimeout } from './api'

function fakeFetch(replies: Array<[number, unknown]>) {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const fetch = (async (url: string, init: RequestInit = {}) => {
        calls.push({ url, init })
        const [status, body] = replies.shift()!
        return {
            ok: status >= 200 && status < 300,
            status,
            json: async () => body,
        } as Response
    }) as typeof globalThis.fetch
    return { fetch, calls }
}

const session = {
    token: 't'.repeat(43),
    role: 'owner',
    userId: '1433132601270468768',
    username: 'dono',
}

describe('createAdminClient', () => {
    test('avisa o uso e lê se a conta é da equipe', async () => {
        const { fetch, calls } = fakeFetch([[200, { staff: true }]])
        const client = createAdminClient('https://api.test/', fetch)
        const usage = {
            userId: '1433132601270468768',
            username: 'dono',
            version: '1.0.12',
            discordVersion: '352.6',
        }
        expect(await client.reportUsage(usage)).toEqual({ staff: true })
        expect(calls[0]!.url).toBe('https://api.test/usage')
        expect(calls[0]!.init.method).toBe('POST')
        expect(JSON.parse(calls[0]!.init.body as string)).toEqual(usage)
    })

    test('desiste quando o servidor não responde', async () => {
        vi.useFakeTimers()
        try {
            const stuck = ((_: string, { signal }: RequestInit) =>
                new Promise((_, reject) =>
                    signal!.addEventListener('abort', () =>
                        reject(new Error('aborted')),
                    ),
                )) as typeof globalThis.fetch
            const result = createAdminClient('https://api.test', stuck)
                .loginConfig()
                .catch(error => error)
            await vi.advanceTimersByTimeAsync(RequestTimeout)
            expect(await result).toMatchObject({ code: 'NETWORK' })
        } finally {
            vi.useRealTimers()
        }
    })

    test('troca o código por uma sessão', async () => {
        const { fetch, calls } = fakeFetch([[200, session]])
        expect(
            await createAdminClient('https://api.test', fetch).login('abc'),
        ).toEqual(session)
        expect(calls[0]!.url).toBe('https://api.test/auth/discord')
        expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
            code: 'abc',
        })
    })

    test('login pelo navegador: espera a autorização e confirma com o código', async () => {
        const { fetch, calls } = fakeFetch([
            [202, { pending: true }],
            [200, { confirm: true }],
            [200, session],
        ])
        const client = createAdminClient('https://api.test', fetch)
        expect(await client.pollBrowserLogin('v')).toBe(false)
        expect(await client.pollBrowserLogin('v')).toBe(true)
        expect(JSON.parse(calls[1]!.init.body as string)).toEqual({
            verifier: 'v',
        })
        expect(await client.confirmBrowserLogin('v', 'ABCD-EFGH')).toEqual(
            session,
        )
        expect(calls[2]!.url).toBe('https://api.test/auth/discord/confirm')
        expect(JSON.parse(calls[2]!.init.body as string)).toEqual({
            verifier: 'v',
            code: 'ABCD-EFGH',
        })
    })

    test('código errado vira mensagem clara', async () => {
        const { fetch } = fakeFetch([[400, { error: 'WRONG_CODE' }]])
        await expect(
            createAdminClient('https://api.test', fetch).confirmBrowserLogin(
                'v',
                'x',
            ),
        ).rejects.toMatchObject({
            code: 'WRONG_CODE',
            message: 'Código errado. Confira o código mostrado no navegador',
        })
    })

    test('rotas do painel mandam a sessão e montam a busca', async () => {
        const { fetch, calls } = fakeFetch([
            [200, { total: 0, users: [] }],
            [200, { removed: true }],
        ])
        const panel = createAdminClient('https://api.test', fetch).panel(
            session.token,
        )
        await panel.users({ search: 'ful ano', premium: true, offset: 50 })
        expect(calls[0]!.url).toBe(
            'https://api.test/panel/users?search=ful%20ano&premium=1&offset=50',
        )
        expect(
            (calls[0]!.init.headers as Record<string, string>).authorization,
        ).toBe(`Bearer ${session.token}`)

        await panel.revokePremium('123456789012345678', 'manual')
        expect(calls[1]!.url).toBe(
            'https://api.test/panel/premium/123456789012345678/manual',
        )
        expect(calls[1]!.init.method).toBe('DELETE')
    })

    test('erro da API vira mensagem em português', async () => {
        const { fetch } = fakeFetch([
            [403, { error: 'FORBIDDEN', message: 'Só o dono pode fazer isso' }],
            [401, { error: 'UNAUTHORIZED' }],
            [500, null],
        ])
        const panel = createAdminClient('https://api.test', fetch).panel('x')
        await expect(panel.admins()).rejects.toMatchObject({
            code: 'FORBIDDEN',
            message: 'Só o dono pode fazer isso',
        })
        const expired = await panel.me().catch(error => error)
        expect(expired).toBeInstanceOf(AdminApiError)
        expect(expired.status).toBe(401)
        expect(expired.message).toBe('Sua sessão venceu. Entre de novo')
        await expect(panel.stats()).rejects.toMatchObject({
            message: 'O servidor do KaosCord deu erro. Tente de novo',
        })
    })

    test('sem internet a mensagem é clara', async () => {
        const fetch = (async () => {
            throw new TypeError('Network request failed')
        }) as typeof globalThis.fetch
        await expect(
            createAdminClient('https://api.test', fetch).loginConfig(),
        ).rejects.toMatchObject({
            code: 'NETWORK',
            message:
                'Sem conexão com o servidor do KaosCord. Confira a internet e tente de novo',
        })
    })

    test('badges e avisos usam as rotas certas', async () => {
        const badge = {
            label: 'Apoiador',
            description: 'Ajudou.',
            icon: null,
            link: null,
            premium: false,
            position: 0,
        }
        const { fetch, calls } = fakeFetch([
            [200, { badges: [] }],
            [200, { badges: [] }],
            [200, { removed: true }],
            [200, { badges: ['apoiador'] }],
            [200, { removed: true }],
            [200, { notices: [] }],
            [200, { id: 3 }],
            [200, { removed: true }],
        ])
        const client = createAdminClient('https://api.test', fetch)
        const panel = client.panel(session.token)
        await panel.badges()
        await panel.saveBadge('apoiador', badge)
        await panel.deleteBadge('apoiador')
        await panel.grantBadge('333333333333333333', 'apoiador')
        await panel.revokeBadge('333333333333333333', 'apoiador')
        await client.notices(2)
        expect(
            await panel.publishNotice({ body: 'Oi', kind: 'notice' }),
        ).toEqual({ id: 3 })
        await panel.deleteNotice(3)
        expect(calls.map(call => `${call.init.method} ${call.url}`)).toEqual([
            'GET https://api.test/panel/badges',
            'PUT https://api.test/panel/badges/apoiador',
            'DELETE https://api.test/panel/badges/apoiador',
            'PUT https://api.test/panel/users/333333333333333333/badges/apoiador',
            'DELETE https://api.test/panel/users/333333333333333333/badges/apoiador',
            'GET https://api.test/notices?after=2',
            'POST https://api.test/panel/notices',
            'DELETE https://api.test/panel/notices/3',
        ])
        expect(JSON.parse(calls[1]!.init.body as string)).toEqual(badge)
        expect(calls[5]!.init.headers).toEqual({})
    })
})
