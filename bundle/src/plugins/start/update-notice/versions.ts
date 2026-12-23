export const SnoozeTime = 24 * 60 * 60 * 1000

export interface Latest {
    tag: string
    discord?: string
}

export interface Installed {
    kaoscord: string
    discord: string
}

export interface Update {
    name: string
    from: string
    to: string
}

export interface Snooze {
    version: string
    at: number
}

const VersionPattern = /^(\d+(?:\.\d+)*)(-\S+)?(?:\s.*)?$/

interface ParsedVersion {
    nums: number[]
    preview: boolean
}

function parse(version: string): ParsedVersion | null {
    const match = VersionPattern.exec(version.trim())
    if (!match) return null
    return { nums: match[1]!.split('.').map(Number), preview: !!match[2] }
}

const shortOf = (version: string) => version.trim().split(/\s/)[0] ?? version

export function isNewerVersion(candidate: string, current: string) {
    const a = parse(candidate)
    const b = parse(current)
    if (!a || !b) return false
    for (let i = 0; i < Math.max(a.nums.length, b.nums.length); i++) {
        const diff = (a.nums[i] ?? 0) - (b.nums[i] ?? 0)
        if (diff) return diff > 0
    }
    return !a.preview && b.preview
}

export function parseLatest(text: string): Latest | null {
    try {
        const data = JSON.parse(text)
        const tag = typeof data?.tag === 'string' ? parse(data.tag) : null
        if (!tag || tag.preview) return null
        return typeof data.discord === 'string' && parse(data.discord)
            ? { tag: data.tag, discord: data.discord }
            : { tag: data.tag }
    } catch {
        return null
    }
}

export function updatesOf(latest: Latest, installed: Installed): Update[] {
    const updates: Update[] = []
    if (isNewerVersion(latest.tag, installed.kaoscord))
        updates.push({
            name: 'KaosCord',
            from: shortOf(installed.kaoscord),
            to: shortOf(latest.tag),
        })
    if (latest.discord && isNewerVersion(latest.discord, installed.discord))
        updates.push({
            name: 'Discord',
            from: shortOf(installed.discord),
            to: shortOf(latest.discord),
        })
    return updates
}

export function noticeDue(
    snooze: Snooze | undefined,
    version: string,
    now: number,
) {
    return (
        !snooze || snooze.version !== version || now - snooze.at >= SnoozeTime
    )
}
