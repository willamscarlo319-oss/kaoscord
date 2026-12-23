import { InternalPluginFlags, PluginFlags, PluginStatus } from './constants'
import { getInternalPluginMeta } from './registry'
import type { AnyPlugin, InternalPluginMeta } from './types'

const Flag = PluginFlags

export function isPluginEnabled(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    return Boolean(meta.flags & Flag.Enabled)
}

export function isPluginStartedLate(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    return Boolean(meta.flags & Flag.StartedLate)
}

export function isPluginEssential({ iflags }: InternalPluginMeta): boolean {
    return Boolean(iflags & InternalPluginFlags.Essential)
}

export function isPluginInternal({ iflags }: InternalPluginMeta): boolean {
    return Boolean(iflags & InternalPluginFlags.Internal)
}

export function hasPluginStub({ hasStub }: InternalPluginMeta): boolean {
    return Boolean(hasStub)
}

export function isPluginErrored(plugin: AnyPlugin): boolean {
    return (
        plugin.errors.length > 0 ||
        getInternalPluginMeta(plugin).nativeErrors.length > 0
    )
}

export function isPluginStarted(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    return Boolean(meta.status & PluginStatus.Started)
}

export function isPluginStopped(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    return meta.status === 0
}

export function isPluginPendingReload(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    return Boolean(meta.flags & Flag.PendingReload)
}

export function isPluginPendingUpdate(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    return Boolean(meta.flags & Flag.PendingUpdate)
}

export function isPluginFailed(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    return Boolean(meta.flags & Flag.Failed)
}

export function isPluginAttached(plugin: AnyPlugin): boolean {
    return getInternalPluginMeta(plugin).attached
}

export function requirePluginStartableState(plugin: AnyPlugin) {
    if (!isPluginAttached(plugin))
        throw new Error(
            `O plugin "${plugin.manifest.id}" não tem implementação`,
        )

    if (!isPluginEnabled(plugin))
        throw new Error(`O plugin "${plugin.manifest.id}" não está ativado`)

    if (isPluginPendingReload(plugin))
        throw new Error(
            `O plugin "${plugin.manifest.id}" precisa recarregar antes de ser iniciado de novo`,
        )

    if (isPluginFailed(plugin))
        throw new Error(
            `Não foi possível carregar o plugin "${plugin.manifest.id}" nesta sessão (recarregue para tentar de novo)`,
        )
}

export function isPluginStartable(plugin: AnyPlugin): boolean {
    try {
        requirePluginStartableState(plugin)
        return true
    } catch {
        return false
    }
}
