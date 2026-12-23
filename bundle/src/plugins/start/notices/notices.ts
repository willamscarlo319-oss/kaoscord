export type NoticeKind = 'notice' | 'update'

export interface Notice {
    id: number
    title: string | null
    body: string
    link: string | null
    kind: NoticeKind
    createdAt: number
}

const Kinds: ReadonlySet<string> = new Set<NoticeKind>(['notice', 'update'])

const optionalText = (value: unknown) =>
    typeof value === 'string' && value ? value : null

function parseNotice(value: unknown): Notice | null {
    if (typeof value !== 'object' || value === null) return null
    const raw = value as Record<string, unknown>
    if (
        !Number.isInteger(raw.id) ||
        typeof raw.body !== 'string' ||
        typeof raw.kind !== 'string' ||
        !Kinds.has(raw.kind) ||
        typeof raw.createdAt !== 'number' ||
        !Number.isFinite(raw.createdAt)
    )
        return null

    return {
        id: raw.id as number,
        title: optionalText(raw.title),
        body: raw.body,
        link: optionalText(raw.link),
        kind: raw.kind as NoticeKind,
        createdAt: raw.createdAt,
    }
}

export function parseNotices(value: unknown): Notice[] {
    const list = (value as { notices?: unknown } | null)?.notices
    if (!Array.isArray(list)) throw new Error('Resposta de avisos inválida')

    const notices: Notice[] = []
    for (const item of list) {
        const notice = parseNotice(item)
        if (notice) notices.push(notice)
    }
    return notices
}

const byDate = (a: Notice, b: Notice) =>
    a.createdAt - b.createdAt || a.id - b.id

export function mergeNotices(current: Notice[], incoming: Notice[]): Notice[] {
    const byId = new Map<number, Notice>()
    for (const notice of current) byId.set(notice.id, notice)
    for (const notice of incoming) byId.set(notice.id, notice)
    return [...byId.values()].sort(byDate)
}

export function latestId(notices: Notice[]): number {
    let latest = 0
    for (const { id } of notices) if (id > latest) latest = id
    return latest
}

export function unreadCount(notices: Notice[], lastReadId: number): number {
    let count = 0
    for (const { id } of notices) if (id > lastReadId) count++
    return count
}

export function freshNotices(before: Notice[], after: Notice[]): Notice[] {
    const known = latestId(before)
    return after.filter(notice => notice.id > known)
}

export type NoticesPageFetcher = (after?: number) => Promise<Notice[]>

export async function collectNotices(
    fetchPage: NoticesPageFetcher,
    pageSize: number,
    maxPages: number,
): Promise<Notice[]> {
    let all: Notice[] = []
    let after: number | undefined

    for (let page = 0; page < maxPages; page++) {
        const notices = await fetchPage(after)
        all = mergeNotices(all, notices)

        const next = latestId(notices)
        if (notices.length < pageSize || next <= (after ?? 0)) break
        after = next
    }

    return all
}
