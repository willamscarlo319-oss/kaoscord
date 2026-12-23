export const AdminApiUrl = 'https://kaoscord.squareweb.app'
export const RequestTimeout = 20_000

export type Role = 'owner' | 'admin'
export type PremiumSource = 'paid' | 'booster' | 'manual'

export interface Session {
    token: string
    role: Role
    userId: string
    username: string
}

export interface LoginConfig {
    clientId: string
    redirectUri: string
    scopes: string[]
    authorizeUrl: string
}

export interface Usage {
    userId: string
    username?: string
    version?: string
    discordVersion?: string
}

export interface AppUser {
    userId: string
    username: string | null
    version: string | null
    discordVersion: string | null
    firstSeen: number
    lastSeen: number
    premium: PremiumSource[]
}

export interface UserPage {
    total: number
    users: AppUser[]
}

export interface Stats {
    users: {
        total: number
        active1d: number
        active7d: number
        active30d: number
    }
    versions: Array<{ version: string; count: number }>
    premium: { total: number } & Record<PremiumSource, number>
    payments?: { paid: number; revenue: number }
}

export interface PremiumEntry {
    source: PremiumSource
    grantedAt: number
    expiresAt: number | null
    note: string | null
    active: boolean
}

export interface Payment {
    id: string
    status: string
    amount: number
    createdAt: number
    paidAt: number | null
}

export interface UserDetail {
    userId: string
    user: Omit<AppUser, 'premium'> | null
    role: Role | null
    premium: PremiumEntry[]
    badges: string[]
    payments?: Payment[]
}

export interface BadgeInput {
    label: string
    description: string
    icon: string | null
    link: string | null
    premium: boolean
    position: number
}

export interface PanelBadge extends BadgeInput {
    id: string
    count: number
}

export type NoticeKind = 'notice' | 'update'

export interface NoticeInput {
    title?: string
    body: string
    link?: string
    kind: NoticeKind
}

export interface Notice {
    id: number
    title: string | null
    body: string
    link: string | null
    kind: NoticeKind
    createdAt: number
}

export interface AdminEntry {
    userId: string
    username: string | null
    addedBy: string
    addedAt: number
    note: string | null
}

export interface Team {
    owners: string[]
    admins: AdminEntry[]
}

export interface AuditEntry {
    id: number
    actorId: string
    actorName: string | null
    action: string
    targetId: string | null
    targetName: string | null
    detail: Record<string, unknown> | null
    at: number
}

export interface UserQuery {
    search?: string
    premium?: boolean
    offset?: number
}

export interface PremiumGrant {
    source: PremiumSource
    expiresAt: number | null
    note?: string
}

const Messages: Record<string, string> = {
    UNAUTHORIZED: 'Sua sessão venceu. Entre de novo',
    NOT_STAFF: 'Esta conta não faz parte da equipe do KaosCord',
    OAUTH_FAILED: 'O Discord recusou a autorização. Tente de novo',
    PANEL_DISABLED: 'O painel ainda não foi ligado no servidor do KaosCord',
    RATE_LIMITED: 'Muitas tentativas. Espere alguns minutos e tente de novo',
    LOGIN_NOT_FOUND: 'Este login venceu. Tente de novo',
    WRONG_CODE: 'Código errado. Confira o código mostrado no navegador',
    TOO_MANY_ATTEMPTS: 'Código errado muitas vezes. Comece o login de novo',
    NOT_AUTHORIZED_YET: 'Autorize no navegador primeiro',
    INVALID_USER_ID: 'ID do Discord inválido',
    INVALID_EXPIRES_AT: 'O prazo precisa ser no futuro',
    BADGE_NOT_FOUND: 'Essa badge não existe mais',
}

export class AdminApiError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        message: string,
    ) {
        super(message)
        this.name = 'AdminApiError'
    }
}

const query = (params: Record<string, string | number | undefined>) => {
    const parts = Object.entries(params)
        .filter(([, value]) => value !== undefined && value !== '')
        .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    return parts.length ? `?${parts.join('&')}` : ''
}

export function createAdminClient(
    baseUrl: string = AdminApiUrl,
    fetch: typeof globalThis.fetch = globalThis.fetch,
) {
    const base = baseUrl.replace(/\/+$/, '')

    async function request<T>(
        method: string,
        path: string,
        { body, token }: { body?: unknown; token?: string } = {},
    ): Promise<{ status: number; data: T }> {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), RequestTimeout)
        let response: Response
        try {
            response = await fetch(`${base}${path}`, {
                method,
                signal: controller.signal,
                headers: {
                    ...(body === undefined
                        ? {}
                        : { 'content-type': 'application/json' }),
                    ...(token ? { authorization: `Bearer ${token}` } : {}),
                },
                body: body === undefined ? undefined : JSON.stringify(body),
            })
        } catch {
            throw new AdminApiError(
                0,
                'NETWORK',
                'Sem conexão com o servidor do KaosCord. Confira a internet e tente de novo',
            )
        } finally {
            clearTimeout(timer)
        }
        const data = (await response.json().catch(() => null)) as any
        if (!response.ok) {
            const code = typeof data?.error === 'string' ? data.error : 'ERROR'
            const message =
                Messages[code] ??
                (typeof data?.message === 'string' && response.status < 500
                    ? data.message
                    : 'O servidor do KaosCord deu erro. Tente de novo')
            throw new AdminApiError(response.status, code, message)
        }
        return { status: response.status, data }
    }

    async function call<T>(
        method: string,
        path: string,
        options?: { body?: unknown; token?: string },
    ) {
        return (await request<T>(method, path, options)).data
    }

    return {
        reportUsage: (usage: Usage) =>
            call<{ staff: boolean }>('POST', '/usage', { body: usage }),
        loginConfig: () => call<LoginConfig>('GET', '/auth/config'),
        login: (code: string) =>
            call<Session>('POST', '/auth/discord', { body: { code } }),
        beginBrowserLogin: () =>
            call<{ state: string; verifier: string }>(
                'POST',
                '/auth/discord/begin',
            ),
        async pollBrowserLogin(verifier: string) {
            const { status } = await request<{ confirm: true }>(
                'POST',
                '/auth/discord/poll',
                { body: { verifier } },
            )
            return status !== 202
        },
        notices: (after = 0) =>
            call<{ notices: Notice[] }>(
                'GET',
                `/notices${query({ after: after || undefined })}`,
            ),
        confirmBrowserLogin: (verifier: string, code: string) =>
            call<Session>('POST', '/auth/discord/confirm', {
                body: { verifier, code },
            }),
        panel(token: string) {
            function get<T>(path: string) {
                return call<T>('GET', path, { token })
            }
            return {
                logout: () =>
                    call<{ ok: boolean }>('POST', '/auth/logout', { token }),
                me: () => get<Omit<Session, 'token'>>('/panel/me'),
                stats: () => get<Stats>('/panel/stats'),
                users: ({ search, premium, offset }: UserQuery = {}) =>
                    get<UserPage>(
                        `/panel/users${query({
                            search: search?.trim(),
                            premium: premium ? 1 : undefined,
                            offset: offset || undefined,
                        })}`,
                    ),
                user: (userId: string) =>
                    get<UserDetail>(
                        `/panel/users/${encodeURIComponent(userId)}`,
                    ),
                grantPremium: (userId: string, grant: PremiumGrant) =>
                    call<{ premium: boolean }>(
                        'PUT',
                        `/panel/premium/${encodeURIComponent(userId)}`,
                        { token, body: grant },
                    ),
                revokePremium: (userId: string, source: PremiumSource) =>
                    call<{ removed: boolean }>(
                        'DELETE',
                        `/panel/premium/${encodeURIComponent(userId)}/${source}`,
                        { token },
                    ),
                admins: () => get<Team>('/panel/admins'),
                addAdmin: (userId: string, note?: string) =>
                    call<Team>(
                        'PUT',
                        `/panel/admins/${encodeURIComponent(userId)}`,
                        { token, body: { note } },
                    ),
                removeAdmin: (userId: string) =>
                    call<{ removed: boolean }>(
                        'DELETE',
                        `/panel/admins/${encodeURIComponent(userId)}`,
                        { token },
                    ),
                audit: () => get<{ entries: AuditEntry[] }>('/panel/audit'),
                badges: () => get<{ badges: PanelBadge[] }>('/panel/badges'),
                saveBadge: (id: string, badge: BadgeInput) =>
                    call<{ badges: PanelBadge[] }>(
                        'PUT',
                        `/panel/badges/${encodeURIComponent(id)}`,
                        { token, body: badge },
                    ),
                deleteBadge: (id: string) =>
                    call<{ removed: boolean }>(
                        'DELETE',
                        `/panel/badges/${encodeURIComponent(id)}`,
                        { token },
                    ),
                grantBadge: (userId: string, id: string) =>
                    call<{ badges: string[] }>(
                        'PUT',
                        `/panel/users/${encodeURIComponent(userId)}/badges/${encodeURIComponent(id)}`,
                        { token },
                    ),
                revokeBadge: (userId: string, id: string) =>
                    call<{ removed: boolean }>(
                        'DELETE',
                        `/panel/users/${encodeURIComponent(userId)}/badges/${encodeURIComponent(id)}`,
                        { token },
                    ),
                publishNotice: (notice: NoticeInput) =>
                    call<{ id: number }>('POST', '/panel/notices', {
                        token,
                        body: notice,
                    }),
                deleteNotice: (id: number) =>
                    call<{ removed: boolean }>(
                        'DELETE',
                        `/panel/notices/${id}`,
                        { token },
                    ),
            }
        },
    }
}

export type AdminClient = ReturnType<typeof createAdminClient>
export type PanelClient = ReturnType<AdminClient['panel']>
