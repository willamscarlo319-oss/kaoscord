import { TypedEventEmitter } from '@kaoscord/discord/common/utils'
import type { PluginOptions } from '../types'
import type {
    AnyPlugin,
    PluginInstallEvent,
    PluginInstallReadyEvent,
} from './types'

export const pEmitter = new TypedEventEmitter<{
    register: [AnyPlugin, PluginOptions<any>, update?: true]
    unregister: [AnyPlugin]
    stateUpdate: [AnyPlugin]
    statusUpdate: [AnyPlugin]
    metadataUpdate: [AnyPlugin]
    liveChange: [AnyPlugin]
    install: [PluginInstallEvent]
    installReady: [PluginInstallReadyEvent]
}>()

pEmitter.emitter.setMaxListeners(100)
