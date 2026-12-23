import { parseBundleVersion } from './manifest'
import { callPluginSystemMethodSync } from './native'

export const { storageRootPath, distRootPath, defaultsOnlySlot } =
    callPluginSystemMethodSync('kaoscord.plugins.getConstants', [])

export const InternalPluginVersion = parseBundleVersion(__BUILD_VERSION__)

export const MaxStopWaitTime = 5000

export const PluginStatus = {
    PreIniting: 1 << 0,
    PreInited: 1 << 1,
    Initing: 1 << 2,
    Inited: 1 << 3,
    Starting: 1 << 4,
    Started: 1 << 5,
    Stopping: 1 << 6,
}

export const PluginFlags = {
    Enabled: 1 << 0,
    RequiredByUser: 1 << 1,
    PendingReload: 1 << 2,
    StartedLate: 1 << 3,
    PendingUpdate: 1 << 4,
    Failed: 1 << 5,
}

export const PluginApiLevel = {
    None: 0,
    PreInit: 1,
    Init: 2,
    Start: 3,
} as const

export const InternalPluginFlags = {
    Internal: 1 << 0,
    Essential: 1 << 1,
    API: 1 << 2,
}
