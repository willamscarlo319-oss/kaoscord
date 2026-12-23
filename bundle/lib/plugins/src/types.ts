import type { PluginApiComponents } from '@kaoscord/components/types'
import type { FunctionComponent } from 'react'
import type {
    InitPluginApiDiscord,
    PreInitPluginApiDiscord,
} from './apis/discord'
import type { PluginApiExternals } from './apis/externals'
import type { PluginApiModules } from './apis/modules'
import type { PluginApiPlugins } from './apis/plugins'
import type { PluginApiReact } from './apis/react'

// biome-ignore lint/suspicious/noEmptyInterface: To be extended by actual extensions
export interface PluginApiExtensionsOptions {}

export interface UnscopedPreInitPluginApi<
    // biome-ignore lint/correctness/noUnusedVariables: This is for plugin API extensions
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> {
    modules: PluginApiModules
    patcher: typeof import('@kaoscord/patcher')
    plugins: PluginApiPlugins
    react: PluginApiReact
    assets: typeof import('@kaoscord/assets')
    externals: PluginApiExternals
    components: unknown
    discord: PreInitPluginApiDiscord
}

export interface UnscopedInitPluginApi<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> extends UnscopedPreInitPluginApi<O> {
    components: PluginApiComponents
    discord: InitPluginApiDiscord
}

export interface UnscopedPluginApi<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> extends UnscopedInitPluginApi<O> {}

export type PluginCleanup = () => any

export type PluginCleanupApi = (...fns: PluginCleanup[]) => void

export type PluginDecorateApi<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
    S extends
        keyof PluginApiInLifecycleMap<O> = keyof PluginApiInLifecycleMap<O>,
> = (decorator: PluginApiDecorator<O, S>) => void | (() => unknown)

export type PluginApiDecorator<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
    S extends
        keyof PluginApiInLifecycleMap<O> = keyof PluginApiInLifecycleMap<O>,
> = (plugin: Plugin<O, S>, options: O) => void

export interface PreInitPluginApi<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> {
    decorate: PluginDecorateApi<O, 'PreInit'>
    unscoped: UnscopedPreInitPluginApi
    cleanup: PluginCleanupApi
    plugin: Plugin<O, 'PreInit'>
}

export interface InitPluginApi<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> extends PreInitPluginApi<O> {
    decorate: PluginDecorateApi<O, 'Init'>
    unscoped: UnscopedInitPluginApi
    plugin: Plugin<O, 'Init'>
}

export interface PluginApi<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> extends InitPluginApi<O> {
    decorate: PluginDecorateApi<O, 'Start'>
    unscoped: UnscopedPluginApi
    plugin: Plugin<O, 'Start'>
}

export interface PluginManifest {
    format: number
    id: string
    name: string
    author: string
    contributors?: string[]
    description: string
    icon?: string
    dependencies?: Record<string, PluginDependencyConstraint>
    version: PluginVersion
    i18n?: Record<string, PluginLocalizedText>
    library?: boolean
}

export interface PluginLocalizedText {
    name?: string | null
    description?: string | null
}

export interface PluginVersion {
    nums: number[]
    label?: string
}

export interface PluginDependencyConstraint {
    version?: string
    optional?: boolean
}

export interface PluginOptions<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> extends PluginLifecycles<O> {
    SettingsComponent?: PluginSettingsComponent<O>
}

export type PluginOptionsFactory<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> = () => PluginOptions<O>

export interface PluginLifecycles<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> {
    preInit?: (this: Plugin<O, 'PreInit'>, api: PreInitPluginApi<O>) => any
    init?: (this: Plugin<O, 'Init'>, api: InitPluginApi<O>) => any
    start?: (this: Plugin<O, 'Start'>, api: PluginApi<O>) => any
    stop?: (this: Plugin<O, 'Start'>, api: PluginApi<O>) => any
}

export interface Plugin<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
    S extends
        keyof PluginApiInLifecycleMap<O> = keyof PluginApiInLifecycleMap<O>,
> {
    manifest: PluginManifest
    lifecycles: PluginLifecycles<O>

    startedLate: boolean
    errors: readonly unknown[]
    reportError(e: unknown): void

    SettingsComponent?: PluginSettingsComponent<O>

    disable(this: Plugin<O, S>): Promise<void>
    stop(this: Plugin<O, S>): Promise<void>
    requireReload(this: Plugin<O, S>): void

    api: PluginApiInLifecycleMap<O>[S]
}

export type PluginApiInLifecycleMap<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> = {
    Register: undefined
    PreInit: PreInitPluginApi<O>
    Init: InitPluginApi<O>
    Start: PluginApi<O>
}

export interface PluginSettingsComponent<
    O extends PluginApiExtensionsOptions = PluginApiExtensionsOptions,
> extends FunctionComponent<{ api: PluginApi<O> }> {}

declare module '@kaoscord/modules/native' {
    export interface NativeMethods {
        'kaoscord.plugins.getConstants': [
            [],
            {
                storageRootPath: string
                distRootPath: string
                defaultsOnlySlot: string
            },
        ]
    }
}
