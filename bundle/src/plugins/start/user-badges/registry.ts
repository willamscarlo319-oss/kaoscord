import type { ImageSourcePropType } from 'react-native'

export interface Badge {
    label: string
    description: string
    icon: ImageSourcePropType
    link?: string
    bnw?: boolean
    showDialog?: boolean
}

export interface RemoteBadge {
    id: string
    label: string
    description: string
    icon: string | null
    link: string | null
}

export interface BadgeList {
    badges: RemoteBadge[]
    users: Record<string, string[]>
}

export interface BadgeEntry {
    id: string
    badge: Badge
}

interface LocalBadges {
    badges: Record<string, Badge>
    users: Record<string, string[]>
    fallbackIcon: ImageSourcePropType
}

const Snowflake = /^\d{17,20}$/
const BadgeId = /^[a-z0-9_-]{2,32}$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const isText = (value: unknown, max: number): value is string =>
    typeof value === 'string' && value.length > 0 && value.length <= max

function isHttps(value: unknown): value is string | null {
    if (value === null) return true
    if (!isText(value, 500)) return false
    try {
        return new URL(value).protocol === 'https:'
    } catch {
        return false
    }
}

function parseBadge(value: unknown): RemoteBadge | null {
    if (!isRecord(value)) return null
    const { id, label, description } = value
    const icon = value.icon ?? null
    const link = value.link ?? null
    if (
        typeof id !== 'string' ||
        !BadgeId.test(id) ||
        !isText(label, 40) ||
        !isText(description, 120) ||
        !isHttps(icon) ||
        !isHttps(link)
    )
        return null
    return { id, label, description, icon, link }
}

export function parseBadgeList(value: unknown): BadgeList | null {
    if (
        !isRecord(value) ||
        !Array.isArray(value.badges) ||
        !isRecord(value.users)
    )
        return null

    const badges = value.badges
        .map(parseBadge)
        .filter((badge): badge is RemoteBadge => badge !== null)
    const known = new Set(badges.map(badge => badge.id))
    const users: Record<string, string[]> = {}

    for (const [userId, ids] of Object.entries(value.users)) {
        if (!Snowflake.test(userId) || !Array.isArray(ids)) continue
        const valid = ids.filter(
            (id): id is string => typeof id === 'string' && known.has(id),
        )
        if (valid.length) users[userId] = valid
    }

    return { badges, users }
}

export function createBadgeRegistry({
    badges,
    users,
    fallbackIcon,
}: LocalBadges) {
    let remoteBadges: Record<string, Badge> = {}
    let remoteUsers: Record<string, string[]> = {}
    const listeners = new Set<() => void>()

    const toBadge = ({
        label,
        description,
        icon,
        link,
    }: RemoteBadge): Badge => ({
        label,
        description,
        ...(icon ? { icon: { uri: icon } } : { icon: fallbackIcon, bnw: true }),
        ...(link ? { link } : {}),
        showDialog: true,
    })

    const get = (id: string): Badge | undefined =>
        Object.hasOwn(badges, id) ? badges[id] : remoteBadges[id]

    const of = (userId: string): BadgeEntry[] => {
        const ids = [
            ...(users[userId] ?? []),
            ...(remoteUsers[userId] ?? []).filter(
                id => !Object.hasOwn(badges, id),
            ),
        ]
        return [...new Set(ids)].flatMap(id => {
            const badge = get(id)
            return badge ? [{ id, badge }] : []
        })
    }

    return {
        get,
        of,
        has: (userId: string) => of(userId).length > 0,
        update(value: unknown) {
            const list = parseBadgeList(value)
            if (!list) return
            remoteBadges = Object.fromEntries(
                list.badges
                    .filter(badge => !Object.hasOwn(badges, badge.id))
                    .map(badge => [badge.id, toBadge(badge)]),
            )
            remoteUsers = list.users
            for (const listener of listeners) listener()
        },
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => void listeners.delete(listener)
        },
    }
}

export type BadgeRegistry = ReturnType<typeof createBadgeRegistry>
