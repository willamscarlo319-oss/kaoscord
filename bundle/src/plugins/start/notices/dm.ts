import { Dispatcher } from '@kaoscord/discord/common/flux'
import { getStore, onFluxEventDispatched, Stores } from '@kaoscord/discord/flux'
import { withProps } from '@kaoscord/modules/finders/filters'
import { instead } from '@kaoscord/patcher'
import { beforeJSX } from '@kaoscord/react/jsx-runtime'
import { lazyModule } from '@kaoscord/utils/modules/lazy'
import KaosCordIconUri from '../../../assets/KaosCordIcon.webp'
import { KaosCordChannelId, KaosCordUserId } from './constants'
import { planRequest } from './guard'
import {
    ackMessageId,
    channelPayload,
    noticeMessage,
    noticeMessages,
} from './messages'
import { createPinner } from './pin'
import { withoutFakeReadStates } from './versions'
import type { DiscordModules } from '@kaoscord/discord/types'
import type { UnpatchFunction } from '@kaoscord/patcher/types'
import type { FC, ReactNode } from 'react'
import type { HttpMethod } from './guard'
import type { RawChannel } from './messages'
import type { SortedChannels } from './pin'
import type { NoticesSnapshot, NoticesState } from './state'

type Payload = DiscordModules.Flux.DispatcherPayload

interface MessageActions {
    fetchMessages(options: { channelId?: string } | undefined): unknown
    jumpToMessage(options: unknown): unknown
    sendMessage(channelId: string, ...rest: unknown[]): unknown
}

type HttpRequest = (request: unknown, ...rest: unknown[]) => unknown
type HttpMethods = Record<HttpMethod, HttpRequest>

interface HttpModule extends HttpMethods {
    HTTP: HttpMethods
    getAPIBaseURL(): string
}

type AvatarUser = { id?: string } | null | undefined

interface AvatarUtils {
    getUserAvatarURL(user: AvatarUser, ...rest: unknown[]): unknown
    getUserAvatarSource(user: AvatarUser, ...rest: unknown[]): unknown
}

interface AvatarUtilsNamespace {
    getUserAvatarURL(user: AvatarUser, ...rest: unknown[]): unknown
    isDataUri(uri: string): boolean
}

interface ChannelRecordModule {
    createChannelRecordFromServer(channel: RawChannel): unknown
    castChannelRecord(channel: unknown): unknown
}

interface ChannelsDatabase {
    putOne(channel: { id?: string } | null, ...rest: unknown[]): unknown
    putMany(channels: unknown, ...rest: unknown[]): unknown
    deleteManySyncUnsafe(...args: unknown[]): unknown
}

interface MessagesDatabase {
    handleLoadMessagesSuccess(
        action: { channelId?: string },
        ...rest: unknown[]
    ): unknown
    handleMessagePreviewsLoaded(
        action: { messages?: unknown },
        ...rest: unknown[]
    ): unknown
    replaceChannel(...args: unknown[]): unknown
}

interface GuardProps {
    type?: string
    message?: ReactNode
    subtext?: ReactNode
}

interface ChatInputGuardModule {
    default: FC<GuardProps>
    ChatInputGuardContainer: unknown
}

type ChannelStore = { getChannel(id: string): unknown }
type UserStore = { getCurrentUser(): unknown }
type SelectedChannelStore = { getChannelId(): string | null | undefined }
type ConnectionStore = { isConnected(): boolean }
type ReadStateStore = { getAllReadStates(...args: unknown[]): unknown }
type PrivateChannelSortStore = {
    getSortedChannels(...args: unknown[]): SortedChannels
}

const HttpMethodNames: HttpMethod[] = ['get', 'post', 'put', 'patch', 'del']

const GuardMessage = 'Esta é a conversa oficial do KaosCord.'
const GuardSubtext =
    'Aqui chegam avisos e novidades do app. Não é possível responder.'

const AvatarSource = { uri: KaosCordIconUri }

const isFakeChannel = (id: unknown) => id === KaosCordChannelId
const isFakeUser = (user: AvatarUser) => user?.id === KaosCordUserId

function store<T>(name: string): T | undefined {
    try {
        return Stores[name] as unknown as T | undefined
    } catch {
        return undefined
    }
}

const isLoggedIn = () =>
    Boolean(store<UserStore>('UserStore')?.getCurrentUser())

const isConnected = () =>
    store<ConnectionStore>('GatewayConnectionStore')?.isConnected() === true

const isViewing = () =>
    isFakeChannel(
        store<SelectedChannelStore>('SelectedChannelStore')?.getChannelId(),
    )

const channelExists = () =>
    Boolean(store<ChannelStore>('ChannelStore')?.getChannel(KaosCordChannelId))

function dispatch(payload: Payload) {
    void Dispatcher.dispatch(payload).catch(() => {})
}

function withoutFakeChannels(value: unknown) {
    if (!Array.isArray(value)) return value
    return value.filter(
        item => !isFakeChannel((item as { id?: unknown } | null)?.id),
    )
}

function withoutFakeMessages(value: unknown) {
    if (!Array.isArray(value)) return value
    return value.filter(
        item =>
            !isFakeChannel(
                (item as { channel_id?: unknown } | null)?.channel_id,
            ),
    )
}

export function installFakeDm(state: NoticesState): UnpatchFunction {
    const undos: UnpatchFunction[] = []
    let createRecord: ((channel: RawChannel) => unknown) | undefined
    let injected: NoticesSnapshot | undefined
    let pending: ReturnType<typeof setTimeout> | undefined

    function loadMessages({ notices }: NoticesSnapshot) {
        dispatch({
            type: 'LOAD_MESSAGES_SUCCESS',
            channelId: KaosCordChannelId,
            messages: noticeMessages(notices),
            isBefore: false,
            isAfter: false,
            hasMoreBefore: false,
            hasMoreAfter: false,
            limit: 50,
            jump: undefined,
            isStale: false,
        })
    }

    function acknowledge({ notices, lastReadId, unread }: NoticesSnapshot) {
        dispatch({
            type: 'MESSAGE_ACK',
            channelId: KaosCordChannelId,
            messageId: ackMessageId(notices, lastReadId),
            manual: false,
            newMentionCount: unread,
        })
    }

    function remove() {
        injected = undefined
        if (!channelExists()) return
        dispatch({
            type: 'CHANNEL_DELETE',
            channel: {
                id: KaosCordChannelId,
                guild_id: undefined,
                parent_id: undefined,
            },
        })
    }

    function inject(
        snapshot: NoticesSnapshot,
        create: (channel: RawChannel) => unknown,
    ) {
        const record = create(channelPayload(snapshot.notices))
        if (!record) return
        dispatch({ type: 'CHANNEL_CREATE', channel: record })

        const latest = snapshot.notices[snapshot.notices.length - 1]
        if (latest)
            dispatch({
                type: 'MESSAGE_PREVIEWS_LOADED',
                guildId: null,
                messages: [noticeMessage(latest)],
            })

        acknowledge(snapshot)
        injected = snapshot
    }

    function sync() {
        pending = undefined
        const create = createRecord
        if (!create || !isLoggedIn() || !isConnected()) return

        const snapshot = state.get()
        if (!snapshot.visible) {
            remove()
            return
        }

        if (injected !== snapshot || !channelExists()) inject(snapshot, create)
        if (isViewing()) open()
    }

    function schedule() {
        if (pending === undefined) pending = setTimeout(sync, 0)
    }

    function open() {
        state.markRead()
        const snapshot = state.get()
        loadMessages(snapshot)
        acknowledge(snapshot)
    }

    function reset() {
        injected = undefined
        schedule()
    }

    function selected(payload: Payload) {
        if (isFakeChannel(payload.channelId)) schedule()
    }

    undos.push(state.subscribe(schedule))

    Dispatcher.subscribe('CONNECTION_OPEN', reset)
    undos.push(() => Dispatcher.unsubscribe('CONNECTION_OPEN', reset))
    Dispatcher.subscribe('CONNECTION_RESUMED', schedule)
    undos.push(() => Dispatcher.unsubscribe('CONNECTION_RESUMED', schedule))
    Dispatcher.subscribe('CHANNEL_SELECT', selected)
    undos.push(() => Dispatcher.unsubscribe('CHANNEL_SELECT', selected))

    undos.push(
        lazyModule(
            withProps<ChannelRecordModule>(
                'createChannelRecordFromServer',
                'castChannelRecord',
            ),
        ).use(module => {
            createRecord = channel =>
                module.createChannelRecordFromServer(channel)
            schedule()
        }),
    )

    const messageActions = lazyModule(
        withProps<MessageActions>(
            'fetchMessages',
            'jumpToMessage',
            'sendMessage',
        ),
    )
    undos.push(
        messageActions.instead(
            'fetchMessages',
            function (this: unknown, args, original) {
                if (!isFakeChannel(args[0]?.channelId))
                    return original.apply(this, args)
                open()
                return Promise.resolve(true)
            },
        ),
        messageActions.instead(
            'sendMessage',
            function (this: unknown, args, original) {
                if (isFakeChannel(args[0])) return Promise.resolve()
                return original.apply(this, args)
            },
        ),
    )

    const guardRequest = (method: HttpMethod) =>
        function (
            this: unknown,
            args: Parameters<HttpRequest>,
            original: HttpRequest,
        ) {
            const plan = planRequest(method, args[0])
            switch (plan.action) {
                case 'pass':
                    return original.apply(this, args)
                case 'replace':
                    return original.apply(this, [
                        plan.options,
                        ...args.slice(1),
                    ])
                case 'resolve':
                    if (plan.closed) state.hide()
                    return Promise.resolve(plan.response)
                case 'reject':
                    return Promise.reject(plan.response)
            }
        }

    const http = lazyModule(withProps<HttpModule>('HTTP', 'getAPIBaseURL'))
    const httpObject = http.prop('HTTP')
    for (const method of HttpMethodNames)
        undos.push(
            http.instead(method, guardRequest(method), { optional: true }),
            httpObject.instead(method, guardRequest(method), {
                optional: true,
            }),
        )

    const avatarUtils = lazyModule(
        withProps<AvatarUtils>('getUserAvatarURL', 'getUserAvatarSource'),
    )
    undos.push(
        avatarUtils.instead(
            'getUserAvatarURL',
            function (this: unknown, args, original) {
                if (isFakeUser(args[0])) return KaosCordIconUri
                return original.apply(this, args)
            },
        ),
        avatarUtils.instead(
            'getUserAvatarSource',
            function (this: unknown, args, original) {
                if (isFakeUser(args[0])) return AvatarSource
                return original.apply(this, args)
            },
        ),
        lazyModule(
            withProps<AvatarUtilsNamespace>('getUserAvatarURL', 'isDataUri'),
        ).instead('getUserAvatarURL', function (this: unknown, args, original) {
            if (isFakeUser(args[0])) return KaosCordIconUri
            return original.apply(this, args)
        }),
    )

    const channelsDatabase = lazyModule(
        withProps<ChannelsDatabase>(
            'putOne',
            'putMany',
            'deleteManySyncUnsafe',
        ),
    )
    undos.push(
        channelsDatabase.instead(
            'putOne',
            function (this: unknown, args, original) {
                if (isFakeChannel(args[0]?.id)) return undefined
                return original.apply(this, args)
            },
        ),
        channelsDatabase.instead(
            'putMany',
            function (this: unknown, [channels, ...rest], original) {
                return original.apply(this, [
                    withoutFakeChannels(channels),
                    ...rest,
                ])
            },
        ),
    )

    undos.push(
        getStore<ReadStateStore>('ReadStateStore', readStates => {
            undos.push(
                instead(readStates, 'getAllReadStates', (args, original) =>
                    withoutFakeReadStates(
                        Reflect.apply(original, readStates, args),
                    ),
                ),
            )
        }),
    )

    const pinConversation = createPinner(KaosCordChannelId)
    undos.push(
        getStore<PrivateChannelSortStore>('PrivateChannelSortStore', store => {
            undos.push(
                instead(store, 'getSortedChannels', (args, original) =>
                    pinConversation(Reflect.apply(original, store, args)),
                ),
            )
        }),
    )

    const messagesDatabase = lazyModule(
        withProps<MessagesDatabase>(
            'handleLoadMessagesSuccess',
            'handleMessagePreviewsLoaded',
            'replaceChannel',
        ),
    )
    undos.push(
        messagesDatabase.instead(
            'handleLoadMessagesSuccess',
            function (this: unknown, args, original) {
                if (isFakeChannel(args[0]?.channelId)) return undefined
                return original.apply(this, args)
            },
        ),
        messagesDatabase.instead(
            'handleMessagePreviewsLoaded',
            function (this: unknown, [action, ...rest], original) {
                return original.apply(this, [
                    {
                        ...action,
                        messages: withoutFakeMessages(action?.messages),
                    },
                    ...rest,
                ])
            },
        ),
    )

    undos.push(
        lazyModule(
            withProps<ChatInputGuardModule>(
                'ChatInputGuardContainer',
                'default',
            ),
        ).use(({ default: ChatInputGuard }) =>
            beforeJSX(ChatInputGuard, args => {
                const [type, props, key] = args
                if (props?.type !== 'simple-action' || !isViewing()) return args
                return [
                    type,
                    { ...props, message: GuardMessage, subtext: GuardSubtext },
                    key,
                ]
            }),
        ),
    )

    const dropFakeChannel = (payload: Payload) =>
        isFakeChannel(payload.channelId) ? undefined : payload

    undos.push(
        onFluxEventDispatched('CALL_CONNECT', dropFakeChannel),
        onFluxEventDispatched('VOICE_CHANNEL_SELECT', dropFakeChannel),
        onFluxEventDispatched('CALL_CONNECT_MULTIPLE', payload =>
            Array.isArray(payload.channelIds)
                ? {
                      ...payload,
                      channelIds: payload.channelIds.filter(
                          (id: unknown) => !isFakeChannel(id),
                      ),
                  }
                : payload,
        ),
    )

    return () => {
        if (pending !== undefined) clearTimeout(pending)
        pending = undefined
        if (createRecord && isLoggedIn()) remove()
        while (undos.length)
            try {
                undos.pop()!()
            } catch {}
    }
}
