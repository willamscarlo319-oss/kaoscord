import { KaosCordChannelId, KaosCordUserId } from './constants'
import { snowflakeAt } from './ids'
import type { Notice } from './notices'

export interface RawUser {
    id: string
    username: string
    global_name: string
    discriminator: string
    avatar: string
    bot: boolean
    system: boolean
    public_flags: number
}

export interface RawMessage {
    id: string
    channel_id: string
    type: number
    content: string
    author: RawUser
    timestamp: string
    edited_timestamp: null
    flags: number
    tts: boolean
    pinned: boolean
    mention_everyone: boolean
    mentions: never[]
    mention_roles: never[]
    attachments: never[]
    embeds: never[]
    components: never[]
}

export interface RawChannel {
    id: string
    type: number
    name: string
    flags: number
    recipients: RawUser[]
    last_message_id: string | null
}

const DirectMessageChannel = 1
const DefaultMessage = 0
const UpdateTitle = 'Nova versão do KaosCord'

export const KaosCordUser: RawUser = {
    id: KaosCordUserId,
    username: 'kaoscord',
    global_name: 'KaosCord',
    discriminator: '0000',
    avatar: 'kaoscord',
    bot: true,
    system: true,
    public_flags: 0,
}

export const noticeMessageId = (notice: Notice) =>
    snowflakeAt(notice.createdAt, notice.id)

export function noticeContent(notice: Notice): string {
    const title =
        notice.title ?? (notice.kind === 'update' ? UpdateTitle : null)
    return [title && `**${title}**`, notice.body, notice.link]
        .filter(Boolean)
        .join('\n')
}

export function noticeMessage(notice: Notice): RawMessage {
    return {
        id: noticeMessageId(notice),
        channel_id: KaosCordChannelId,
        type: DefaultMessage,
        content: noticeContent(notice),
        author: KaosCordUser,
        timestamp: new Date(notice.createdAt).toISOString(),
        edited_timestamp: null,
        flags: 0,
        tts: false,
        pinned: false,
        mention_everyone: false,
        mentions: [],
        mention_roles: [],
        attachments: [],
        embeds: [],
        components: [],
    }
}

const newestFirst = (a: RawMessage, b: RawMessage) => {
    const left = BigInt(a.id)
    const right = BigInt(b.id)
    return left === right ? 0 : left > right ? -1 : 1
}

export function noticeMessages(notices: Notice[]): RawMessage[] {
    return notices.map(noticeMessage).sort(newestFirst)
}

export function channelPayload(notices: Notice[]): RawChannel {
    const [latest] = noticeMessages(notices)
    return {
        id: KaosCordChannelId,
        type: DirectMessageChannel,
        name: '',
        flags: 0,
        recipients: [KaosCordUser],
        last_message_id: latest?.id ?? null,
    }
}

export function ackMessageId(notices: Notice[], lastReadId: number): string {
    const read = noticeMessages(notices.filter(n => n.id <= lastReadId))
    return read[0]?.id ?? KaosCordChannelId
}
