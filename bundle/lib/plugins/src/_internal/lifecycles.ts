import { registerJSMethod } from '@kaoscord/modules/native'
import { getErrorStack } from '@kaoscord/utils/error'
import { sleepReject } from '@kaoscord/utils/promise'
import { pUnscopedApi as uapi } from '../apis'
import {
    MaxStopWaitTime,
    PluginApiLevel,
    PluginFlags,
    PluginStatus as Status,
} from './constants'
import {
    addPluginApiDecorator,
    decoratePluginApi,
    pDecoratorsInit,
    pDecoratorsPreInit,
    pDecoratorsStart,
} from './decorators'
import {
    getLinkedDependents,
    getPluginDependencies,
    getPluginDependents,
} from './dependencies'
import { computePendingNodes, pListOrdered, pPending } from './dependency-graph'
import { pEmitter } from './emitter'
import {
    formatPluginSystemErrorPayload,
    isPluginSystemErrorPayload,
} from './errors'
import { callPluginSystemMethod } from './native'
import {
    isPluginErrored,
    isPluginEssential,
    isPluginFailed,
    isPluginStopped,
    requirePluginStartableState,
} from './predicates'
import { getInternalPluginMeta, pList } from './registry'
import {
    addPluginFlags,
    adoptPluginFlags,
    adoptSlotFlags,
    BootSlot,
    isDefaultsOnlyBoot,
    isPluginEnabledInActiveSlot,
    writePluginEnabledState,
} from './state'
import type { InitPluginApi, PluginApi, PreInitPluginApi } from '../types'
import type { AnyPlugin, InternalPluginMeta } from './types'

export async function handlePluginError(
    e: unknown,
    plugin: AnyPlugin,
    critical: boolean,
) {
    ;(plugin.errors as unknown[]).push(e)

    nativeLoggingHook(
        `\u001b[31mPlugin "${plugin.manifest.id}" encountered an error: ${
            isPluginSystemErrorPayload(e)
                ? formatPluginSystemErrorPayload(e)
                : getErrorStack(e)
        }\u001b[0m`,
        2,
    )

    plugin.api?.logger?.error('Plugin encountered an error', e)

    const meta = getInternalPluginMeta(plugin)
    if (!critical || isPluginEssential(meta)) return

    addPluginFlags(plugin, PluginFlags.Failed)
    if (!meta.status)
        await callPluginSystemMethod('kaoscord.plugins.stop', [
            plugin.manifest.id,
        ]).catch(() => {})
    else if (!(meta.status & Status.Stopping))
        await stopPlugin(plugin).catch(() => {})
}

function resolvePluginOptions(
    plugin: AnyPlugin,
    meta: InternalPluginMeta,
): boolean {
    const { optionsFactory } = meta
    if (!optionsFactory) return true

    try {
        const options = optionsFactory()

        meta.optionsFactory = undefined
        meta.options = options
        plugin.lifecycles.preInit = options.preInit
        plugin.lifecycles.init = options.init
        plugin.lifecycles.start = options.start
        plugin.lifecycles.stop = options.stop
        plugin.SettingsComponent = options.SettingsComponent
        return true
    } catch (e) {
        if (!meta.optionsRetried) {
            meta.optionsRetried = true
            nativeLoggingHook(
                `\u001b[33mPlugin "${plugin.manifest.id}" could not load yet, retrying in the next stage: ${getErrorStack(e)}\u001b[0m`,
                1,
            )
            return false
        }
        meta.optionsFactory = undefined
        void meta.handleError(e)
        return false
    }
}

function tryPreparePluginPreInit(plugin: AnyPlugin): boolean {
    const meta = getInternalPluginMeta(plugin)
    if (meta.apiLevel >= PluginApiLevel.PreInit) return true

    if (!resolvePluginOptions(plugin, meta)) return false

    plugin.errors = []

    plugin.api = {
        cleanup: (...items) => {
            meta.cleanups.push(...items)
        },
        plugin,
        unscoped: uapi,
        decorate: decorator => {
            addPluginApiDecorator(pDecoratorsPreInit, plugin, decorator)
        },
    } satisfies PreInitPluginApi

    decoratePluginApi(pDecoratorsPreInit, plugin, meta)
    meta.apiLevel = PluginApiLevel.PreInit
    return true
}

function tryPreparePluginInit(plugin: AnyPlugin) {
    const meta = getInternalPluginMeta(plugin)
    if (meta.apiLevel >= PluginApiLevel.Init) return

    const api = plugin.api as InitPluginApi

    api.decorate = decorator => {
        addPluginApiDecorator(pDecoratorsInit, plugin, decorator)
    }

    decoratePluginApi(pDecoratorsInit, plugin, meta)
    meta.apiLevel = PluginApiLevel.Init
}

function tryPreparePluginStart(plugin: AnyPlugin) {
    const meta = getInternalPluginMeta(plugin)
    if (meta.apiLevel >= PluginApiLevel.Start) return

    const api = plugin.api as PluginApi

    api.decorate = decorator => {
        addPluginApiDecorator(pDecoratorsStart, plugin, decorator)
    }

    decoratePluginApi(pDecoratorsStart, plugin, meta)
    meta.apiLevel = PluginApiLevel.Start
}

export async function disablePluginInActiveSlot(plugin: AnyPlugin) {
    if (!isPluginEnabledInActiveSlot(plugin))
        throw new Error(`O plugin "${plugin.manifest.id}" não está ativado`)

    const meta = getInternalPluginMeta(plugin)

    if (isPluginEssential(meta))
        throw new Error(
            `O plugin "${plugin.manifest.id}" é essencial e não pode ser desativado`,
        )

    await Promise.all(
        getPluginDependents(plugin).map(dep => {
            if (isPluginEnabledInActiveSlot(dep))
                return disablePluginInActiveSlot(dep)
        }),
    )

    if (meta.status && !(meta.status & Status.Stopping))
        await stopPlugin(plugin)

    await writePluginEnabledState(plugin, false, false)

    adoptSlotFlags(
        BootSlot,
        plugin.manifest.id,
        meta.flags & ~PluginFlags.Enabled,
    )
}

export async function enablePluginInActiveSlot(
    plugin: AnyPlugin,
    requiredByUser: boolean,
) {
    if (isPluginEnabledInActiveSlot(plugin))
        throw new Error(`O plugin "${plugin.manifest.id}" já está ativado`)

    await Promise.all(
        getPluginDependencies(plugin).map(dep => {
            if (!isPluginEnabledInActiveSlot(dep))
                return enablePluginInActiveSlot(dep, false)
        }),
    )

    await writePluginEnabledState(plugin, true, requiredByUser)

    adoptPluginFlags(plugin, PluginFlags.Enabled)

    const { flags } = getInternalPluginMeta(plugin)
    if (flags & PluginFlags.Failed)
        adoptSlotFlags(
            BootSlot,
            plugin.manifest.id,
            flags & ~PluginFlags.Failed,
        )
}

export async function runPluginLate(plugin: AnyPlugin) {
    if (isDefaultsOnlyBoot)
        throw new Error(
            `Não é possível iniciar o plugin "${plugin.manifest.id}" enquanto só os plugins padrão estão em uso. Recarregue para aplicar as alterações.`,
        )

    requirePluginStartableState(plugin)

    const meta = getInternalPluginMeta(plugin)
    if (meta.status & Status.Started)
        throw new Error(`O plugin "${plugin.manifest.id}" já foi iniciado`)

    pListOrdered.length = 0
    pPending.add(plugin)
    computePendingNodes()

    for (const plugin of pListOrdered.filter(isPluginStopped)) {
        adoptPluginFlags(plugin, PluginFlags.StartedLate)

        await callPluginSystemMethod('kaoscord.plugins.restart', [
            plugin.manifest.id,
        ])

        getInternalPluginMeta(plugin).nativeErrors = Object.freeze([])
        pEmitter.emit('metadataUpdate', plugin)

        await preInitPlugin(plugin)
        await initPlugin(plugin)
        await startPlugin(plugin)
        if (!isPluginFailed(plugin)) pEmitter.emit('liveChange', plugin)
    }
}

export async function preInitPlugin(plugin: AnyPlugin) {
    requirePluginStartableState(plugin)

    const {
        manifest: { id },
    } = plugin

    const meta = getInternalPluginMeta(plugin)

    if (meta.status & (Status.PreIniting | Status.PreInited))
        throw new Error(
            `Plugin preInit lifecycle for "${id}" is already running`,
        )

    if (!tryPreparePluginPreInit(plugin)) {
        if (!isPluginFailed(plugin)) meta.preInitDeferred = true
        return
    }

    const { lifecycles } = plugin
    const { promises, handleError } = getInternalPluginMeta(plugin)

    let failed = false

    try {
        if (!lifecycles.preInit) return

        meta.status |= Status.PreIniting

        try {
            const prom = lifecycles.preInit.apply(plugin, [
                plugin.api as PreInitPluginApi,
            ])
            promises.push(prom)
            await prom
        } catch (e) {
            failed = true
            await handleError(e)
        } finally {
            meta.status &= ~Status.PreIniting
        }
    } finally {
        if (!failed) meta.status |= Status.PreInited
    }
}

export async function initPlugin(plugin: AnyPlugin) {
    requirePluginStartableState(plugin)

    const {
        manifest: { id },
    } = plugin

    const meta = getInternalPluginMeta(plugin)

    if (meta.status & (Status.Initing | Status.Inited))
        throw new Error(`Plugin init lifecycle for "${id}" is already running`)

    if (meta.preInitDeferred) {
        meta.preInitDeferred = false
        await preInitPlugin(plugin)
        if (isPluginFailed(plugin)) return
    }

    if (!tryPreparePluginPreInit(plugin)) return
    tryPreparePluginInit(plugin)

    const { lifecycles } = plugin
    const { promises, handleError } = meta

    let failed = false

    try {
        if (!lifecycles.init) return

        meta.status |= Status.Initing

        try {
            const prom = lifecycles.init.apply(plugin, [
                plugin.api as InitPluginApi,
            ])
            promises.push(prom)
            await prom
        } catch (e) {
            failed = true
            await handleError(e)
        } finally {
            meta.status &= ~Status.Initing
        }
    } finally {
        if (!failed) meta.status |= Status.Inited
    }
}

export async function startPlugin(plugin: AnyPlugin) {
    requirePluginStartableState(plugin)

    const {
        manifest: { id },
    } = plugin

    const meta = getInternalPluginMeta(plugin)

    if (meta.status & (Status.Starting | Status.Started))
        throw new Error(`Plugin start lifecycle for "${id}" is already running`)

    if (!tryPreparePluginPreInit(plugin)) return
    tryPreparePluginInit(plugin)
    tryPreparePluginStart(plugin)

    const { lifecycles } = plugin
    const { promises, handleError } = getInternalPluginMeta(plugin)

    let failed = false

    try {
        if (!lifecycles.start) return

        meta.status |= Status.Starting

        try {
            const prom = lifecycles.start.apply(plugin, [
                plugin.api as PluginApi,
            ])
            promises.push(prom)
            await prom
        } catch (e) {
            failed = true
            await handleError(e)
        } finally {
            meta.status &= ~Status.Starting
        }
    } finally {
        if (!failed) meta.status |= Status.Started
    }
}

export async function stopPlugin(plugin: AnyPlugin, stopNative = true) {
    const {
        manifest: { id },
    } = plugin

    const meta = getInternalPluginMeta(plugin)

    if (isPluginStopped(plugin))
        throw new Error(`O plugin "${id}" não está rodando`)

    if (isPluginEssential(meta))
        throw new Error(`O plugin "${id}" é essencial e não pode ser parado`)

    if (meta.status & Status.Stopping)
        throw new Error(`O plugin "${id}" já está sendo parado`)

    const { lifecycles } = plugin
    const { promises, handleError } = meta

    if (meta.status & (Status.PreIniting | Status.Initing | Status.Starting))
        await Promise.race([
            !isPluginErrored(plugin) && Promise.all(promises),
            sleepReject(
                MaxStopWaitTime,
                'O plugin demorou demais para responder e foi parado à força',
            ),
        ]).catch(e => {
            addPluginFlags(plugin, PluginFlags.PendingReload)
            return handleError(e)
        })

    await Promise.all(getLinkedDependents(plugin).map(dep => stopPlugin(dep)))

    meta.status |= Status.Stopping

    try {
        if (lifecycles.stop)
            await Promise.race([
                lifecycles.stop.apply(plugin, [plugin.api as PluginApi]),
                sleepReject(
                    MaxStopWaitTime,
                    'O plugin demorou demais para parar e foi parado à força',
                ),
            ])
    } catch (e) {
        await handleError(e)
    } finally {
        await cleanupPlugin(plugin)

        plugin.api = undefined
        meta.apiLevel = PluginApiLevel.None
        meta.promises.length = 0
        meta.cleanups.length = 0
        meta.linkedDependencies.clear()
        meta.status = 0
    }

    if (!isPluginFailed(plugin)) pEmitter.emit('liveChange', plugin)

    if (stopNative) await callPluginSystemMethod('kaoscord.plugins.stop', [id])
}

registerJSMethod('kaoscord.plugins.stopping', async (id: string) => {
    const plugin = pList.get(id)
    if (!plugin || isPluginStopped(plugin)) return

    await stopPlugin(plugin, false)
})

async function cleanupPlugin(plugin: AnyPlugin) {
    const meta = getInternalPluginMeta(plugin)

    async function handleStopError(e: unknown) {
        addPluginFlags(plugin, PluginFlags.PendingReload)
        return meta.handleError(e)
    }

    const proms: Promise<any>[] = []

    for (const cleanup of meta.cleanups)
        try {
            proms.push(cleanup())
        } catch (e) {
            await handleStopError(e)
        }

    await Promise.all(proms)
}
