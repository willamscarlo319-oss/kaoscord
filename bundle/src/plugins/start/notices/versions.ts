import { KaosCordChannelId } from './constants'
import { isNoticeSnowflake } from './ids'

export type CachedVersions = Record<string, unknown>

const MaxReadStateVersion = 1_000_000_000_000

const ReadStateKeys = [
    'read_state_version',
    'highest_last_message_id',
    'private_channels_version',
]

function isDamaged(versions: CachedVersions) {
    return (
        Number(versions.read_state_version) >= MaxReadStateVersion ||
        isNoticeSnowflake(versions.highest_last_message_id) ||
        isNoticeSnowflake(versions.private_channels_version)
    )
}

export function repairVersions<T extends CachedVersions | null | undefined>(
    versions: T,
): T {
    if (!versions || !isDamaged(versions)) return versions
    return Object.fromEntries(
        Object.entries(versions).filter(
            ([key]) => !ReadStateKeys.includes(key),
        ),
    ) as T
}

export function withoutFakeReadStates<T>(readStates: T): T {
    if (!Array.isArray(readStates)) return readStates
    return readStates.filter(
        state =>
            (state as { channelId?: unknown } | null)?.channelId !==
            KaosCordChannelId,
    ) as T
}
