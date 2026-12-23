export interface SortedChannel {
    channelId: string
}

export type SortedChannels = [
    favorites: SortedChannel[],
    channels: SortedChannel[],
]

export function createPinner(channelId: string) {
    let source: SortedChannels | undefined
    let pinned: SortedChannels | undefined

    const isPinned = (entry: SortedChannel) => entry.channelId === channelId
    const isOther = (entry: SortedChannel) => entry.channelId !== channelId

    return (lists: SortedChannels): SortedChannels => {
        const [favorites, channels] = lists
        if (pinned && source?.[0] === favorites && source[1] === channels)
            return pinned

        const entry = favorites.find(isPinned) ?? channels.find(isPinned)
        source = lists
        pinned = entry
            ? [[entry, ...favorites.filter(isOther)], channels.filter(isOther)]
            : lists
        return pinned
    }
}
