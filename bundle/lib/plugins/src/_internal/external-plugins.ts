import { registerJSMethod } from '@kaoscord/modules/native'
import { noop } from '@kaoscord/utils/callback'
import { getErrorStack } from '@kaoscord/utils/error'
import {
    addPluginFlags,
    disablePluginInActiveSlot,
    getInternalPluginMeta,
    getLinkedOptionalDependents,
    InternalPluginFlags,
    isPluginEnabledInActiveSlot,
    PluginFlags,
    pEmitter,
    pList,
    registerInternalPlugin,
    registerPlugin,
    runPluginLate,
    toPluginSystemErrorPayload,
    unregisterPlugin,
} from '.'
import { pPending } from './dependency-graph'
import { callPluginSystemMethod, callPluginSystemMethodSync } from './native'
import { registerRepositoryEvents, setPluginHeld } from './repositories'
import { createOptionsFactory } from './script'
import type { PluginManifest } from '../types'
import type {
    AnyPlugin,
    PluginInstallReadyEvent,
    PluginSource,
    PluginSystemErrorPayload,
} from '.'

interface ExternalPlugin {
    manifest: PluginManifest
    script?: string
    internal?: boolean
    essential?: boolean
    enabledByDefault?: boolean
    api?: boolean
    failed?: boolean
    source?: PluginSource | null
    hasStub?: boolean
    unsatisfiedOptionalDependencies?: string[]
    errors?: PluginSystemErrorPayload[]
}

type PluginInstallResult =
    | { error: false; plugin: ExternalPlugin }
    | { error: PluginSystemErrorPayload }

function registerInstalledPlugin(plugin: ExternalPlugin) {
    try {
        registerExternalPlugin(plugin)
    } catch (e) {
        pEmitter.emit('install', {
            error: toPluginSystemErrorPayload(e),
        })
        return
    }

    pEmitter.emit('install', {
        error: false,
        manifest: plugin.manifest,
        updated: false,
        pending: false,
    })
}

export function registerExternalPlugins() {
    registerJSMethod(
        'kaoscord.plugins.events.pluginInstallResult',
        async function installedHandler(result: PluginInstallResult) {
            if (result.error !== false) {
                pEmitter.emit('install', { error: result.error })
                return
            }

            registerInstalledPlugin(result.plugin)
        },
    )

    registerJSMethod(
        'kaoscord.plugins.events.pluginUpdated',
        async function updatePendingHandler({
            id,
            version,
        }: {
            id: string
            version: string
        }) {
            const plugin = pList.get(id)
            if (plugin) {
                getInternalPluginMeta(plugin).pendingVersion = version
                addPluginFlags(plugin, PluginFlags.PendingUpdate)
                pEmitter.emit('metadataUpdate', plugin)
            }

            pEmitter.emit('install', {
                error: false,
                pending: true,
                id,
                version,
            })
        },
    )

    registerJSMethod(
        'kaoscord.plugins.events.pluginInstallFileReady',
        (event: PluginInstallReadyEvent) => {
            pEmitter.emit('installReady', event)
        },
    )

    registerJSMethod(
        'kaoscord.plugins.events.dependenciesUpdated',
        (update: {
            unsatisfiedOptionalDependencies: Record<
                PluginManifest['id'],
                PluginManifest['id'][]
            >
        }) => {
            if (__DEV__)
                nativeLoggingHook(
                    `\u001b[33mPlugin dependency graph updated: ${JSON.stringify(
                        update,
                    )}\u001b[0m`,
                    1,
                )

            for (const plugin of pList.values()) {
                const deps =
                    update.unsatisfiedOptionalDependencies[plugin.manifest.id]
                if (deps)
                    getInternalPluginMeta(
                        plugin,
                    ).unsatisfiedOptionalDependencies = new Set(deps)
            }
        },
    )

    registerRepositoryEvents()

    const externals = callPluginSystemMethodSync('kaoscord.plugins.list', [])
    if (!externals) return

    for (const external of externals)
        try {
            const known = pList.get(external.manifest.id)

            if (known) {
                if (external.internal) {
                    applyNativeDescriptor(known, external)
                    continue
                }

                unregisterPlugin(known, true)
            }

            registerExternalPlugin(external)
        } catch (e) {
            nativeLoggingHook(
                `\u001b[31mFailed to register external plugin "${external.manifest.id}": ${getErrorStack(e)}\u001b[0m`,
                2,
            )
        }
}

function applyNativeDescriptor(plugin: AnyPlugin, external: ExternalPlugin) {
    const meta = getInternalPluginMeta(plugin)

    meta.source = external.source
    meta.hasStub = external.hasStub
    if (external.unsatisfiedOptionalDependencies)
        meta.unsatisfiedOptionalDependencies = new Set(
            external.unsatisfiedOptionalDependencies,
        )

    if (external.failed) {
        addPluginFlags(plugin, PluginFlags.Failed)
        pPending.delete(plugin)
    }

    if (external.errors?.length)
        meta.nativeErrors = Object.freeze(external.errors)
}

export function registerExternalPlugin(external: ExternalPlugin) {
    const { manifest, script, internal, essential, enabledByDefault, api } =
        external

    if (internal && pList.has(manifest.id)) {
        applyNativeDescriptor(pList.get(manifest.id)!, external)
        return
    }

    const id = internal
        ? registerInternalPlugin(
              manifest,
              createOptionsFactory(manifest.id, script),
              essential || enabledByDefault ? PluginFlags.Enabled : 0,
              InternalPluginFlags.Internal |
                  (essential ? InternalPluginFlags.Essential : 0) |
                  (api ? InternalPluginFlags.API : 0),
          )
        : registerPlugin(
              manifest,
              createOptionsFactory(manifest.id, script),
              enabledByDefault ? PluginFlags.Enabled : 0,
          )

    applyNativeDescriptor(pList.get(id)!, external)

    return id
}

export async function setUpdatesPaused(plugin: AnyPlugin, paused: boolean) {
    const meta = getInternalPluginMeta(plugin)
    const newSource = await setPluginHeld(plugin.manifest.id, paused)
    meta.source = newSource
    pEmitter.emit('metadataUpdate', plugin)
}

export async function uninstallExternalPlugin(plugin: AnyPlugin) {
    const optionals = getLinkedOptionalDependents(plugin)

    if (isPluginEnabledInActiveSlot(plugin))
        await disablePluginInActiveSlot(plugin)

    const { restored } = await callPluginSystemMethod(
        'kaoscord.plugins.uninstall',
        [plugin.manifest.id],
    )

    unregisterPlugin(plugin)
    if (restored) registerInstalledPlugin(restored)

    await Promise.all(optionals.map(dep => runPluginLate(dep).catch(noop)))
}

export async function resyncPluginSources() {
    const externals = await callPluginSystemMethod('kaoscord.plugins.list', [])
    if (!externals) return

    for (const external of externals) {
        const plugin = pList.get(external.manifest.id)
        if (!plugin) continue

        const meta = getInternalPluginMeta(plugin)
        meta.source = external.source
        pEmitter.emit('metadataUpdate', plugin)
    }
}

export function confirmInstallFile(
    token: string,
    accepted: boolean,
): Promise<{ result: 'installed' | 'pending' | 'cancelled' }> {
    return callPluginSystemMethod('kaoscord.plugins.confirmInstallFile', [
        token,
        accepted,
    ])
}

declare module '@kaoscord/modules/native' {
    interface NativeMethods {
        'kaoscord.plugins.list': [[], ExternalPlugin[] | null]
        'kaoscord.plugins.uninstall': [
            [string],
            {
                restored: ExternalPlugin | null
            },
        ]
        'kaoscord.plugins.installFile': [[], null]
        'kaoscord.plugins.confirmInstallFile': [
            [token: string, accepted: boolean],
            { result: 'installed' | 'pending' | 'cancelled' },
        ]
    }
}
