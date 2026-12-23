import { freshNotices, latestId, unreadCount } from './notices'
import type { Notice } from './notices'

export interface StoredNotices {
    notices: Notice[]
    lastReadId: number
    hiddenUpTo: number
    seeded: boolean
}

export interface NoticesSnapshot {
    notices: Notice[]
    lastReadId: number
    unread: number
    visible: boolean
}

export type NoticesState = ReturnType<typeof createNoticesState>

const sameNotices = (a: Notice[], b: Notice[]) =>
    a.length === b.length &&
    a.every((notice, index) => {
        const other = b[index]!
        return (
            notice.id === other.id &&
            notice.title === other.title &&
            notice.body === other.body &&
            notice.link === other.link &&
            notice.kind === other.kind &&
            notice.createdAt === other.createdAt
        )
    })

export function createNoticesState(
    initial: StoredNotices,
    save: (stored: StoredNotices) => void,
) {
    let stored = initial
    let snapshot = snapshotOf(stored)
    const listeners = new Set<() => void>()

    function snapshotOf({ notices, lastReadId, hiddenUpTo }: StoredNotices) {
        return {
            notices,
            lastReadId,
            unread: unreadCount(notices, lastReadId),
            visible: latestId(notices) > hiddenUpTo,
        }
    }

    function commit(next: StoredNotices) {
        stored = next
        snapshot = snapshotOf(next)
        save(next)
        for (const listener of listeners) listener()
    }

    return {
        get: (): NoticesSnapshot => snapshot,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => void listeners.delete(listener)
        },
        replace(notices: Notice[]): Notice[] {
            if (stored.seeded && sameNotices(stored.notices, notices)) return []
            const fresh = stored.seeded
                ? freshNotices(stored.notices, notices)
                : []
            commit({ ...stored, notices, seeded: true })
            return fresh
        },
        markRead() {
            const latest = latestId(stored.notices)
            if (latest <= stored.lastReadId) return
            commit({ ...stored, lastReadId: latest })
        },
        hide() {
            commit({ ...stored, hiddenUpTo: latestId(stored.notices) })
        },
    }
}
