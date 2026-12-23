import { KaosCordChannelId, KaosCordUserId } from './constants'

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'del'

export interface FakeResponse {
    ok: boolean
    hasErr: boolean
    status: number
    body: unknown
    text: string
    headers: Record<string, string>
}

export type RequestPlan =
    | { action: 'pass' }
    | { action: 'replace'; options: Record<string, unknown> }
    | { action: 'resolve'; response: FakeResponse; closed?: boolean }
    | { action: 'reject'; response: FakeResponse }

const FakeIds: ReadonlySet<string> = new Set([KaosCordChannelId, KaosCordUserId])

const respond = (status: number, body: unknown = null): FakeResponse => ({
    ok: status < 400,
    hasErr: status >= 400,
    status,
    body,
    text: '',
    headers: {},
})

const NotFound = { message: 'Unknown Channel', code: 10003 }

function pathOf(url: string) {
    return url.split(/[?#]/)[0]!.replace(/^[a-z]+:\/\/[^/]+/i, '')
}

export function targetsFakeIds(url: string): boolean {
    return pathOf(url)
        .split('/')
        .some(segment => FakeIds.has(segment))
}

const isChannelDelete = (method: HttpMethod, url: string) =>
    method === 'del' &&
    pathOf(url).replace(/\/+$/, '').endsWith(`/channels/${KaosCordChannelId}`)

const isHarmless = (url: string) => /\/(ack|typing)\/?$/.test(pathOf(url))

function withoutFakeChannel(list: unknown[], pick: (item: unknown) => unknown) {
    return list.filter(item => pick(item) !== KaosCordChannelId)
}

function filterBody(
    options: Record<string, unknown>,
    body: Record<string, unknown>,
): RequestPlan {
    const { read_states: readStates, channel_ids: channelIds } = body

    if (Array.isArray(readStates)) {
        const kept = withoutFakeChannel(
            readStates,
            item => (item as { channel_id?: unknown } | null)?.channel_id,
        )
        if (kept.length === readStates.length) return { action: 'pass' }
        if (!kept.length) return { action: 'resolve', response: respond(204) }
        return {
            action: 'replace',
            options: { ...options, body: { ...body, read_states: kept } },
        }
    }

    if (Array.isArray(channelIds)) {
        const kept = withoutFakeChannel(channelIds, item => item)
        if (kept.length === channelIds.length) return { action: 'pass' }
        if (!kept.length)
            return { action: 'resolve', response: respond(200, []) }
        return {
            action: 'replace',
            options: { ...options, body: { ...body, channel_ids: kept } },
        }
    }

    return { action: 'pass' }
}

export function planRequest(method: HttpMethod, request: unknown): RequestPlan {
    const options =
        typeof request === 'object' && request !== null
            ? (request as Record<string, unknown>)
            : null
    const url = typeof request === 'string' ? request : options?.url
    if (typeof url !== 'string') return { action: 'pass' }

    if (targetsFakeIds(url)) {
        if (isChannelDelete(method, url))
            return { action: 'resolve', response: respond(200), closed: true }
        if (isHarmless(url))
            return { action: 'resolve', response: respond(204) }
        return { action: 'reject', response: respond(404, NotFound) }
    }

    const body = options?.body
    if (options && typeof body === 'object' && body !== null)
        return filterBody(options, body as Record<string, unknown>)

    return { action: 'pass' }
}
