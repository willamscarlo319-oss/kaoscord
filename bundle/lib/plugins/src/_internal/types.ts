import type {
    Plugin,
    PluginCleanup,
    PluginManifest,
    PluginOptions,
    PluginOptionsFactory,
} from '../types'
import type { PluginContributorInput } from '../utils'
import type { PluginSystemErrorPayload } from './errors'

export type AnyPlugin = Plugin<any, any>

export type InternalPluginManifest = Omit<
    PluginManifest,
    'version' | 'format' | 'dependencies' | 'author' | 'contributors'
> &
    Partial<Pick<PluginManifest, 'format' | 'dependencies'>> & {
        author: PluginContributorInput | string
        contributors?: (PluginContributorInput | string)[]
        version?: PluginManifest['version'] | string
    } & InternalPluginManifestExtras

export interface InternalPluginManifestExtras {
    defaultSource?:
        | {
              repo: string
              channel?: string
              held?: boolean
          }
        | boolean
    essential?: boolean
    enabledByDefault?: boolean | 'dev' | (string & {})
    api?: boolean
    build?: { devOnly?: boolean }
}

export interface InternalPluginMeta {
    attached: boolean
    handleError: (e: unknown) => Promise<void>
    promises: Promise<void>[]
    cleanups: PluginCleanup[]
    iflags: number
    apiLevel: number
    unsatisfiedOptionalDependencies: ReadonlySet<string>
    linkedDependencies: Set<string>
    options: PluginOptions<any>
    optionsFactory?: PluginOptionsFactory<any>
    optionsRetried?: boolean
    preInitDeferred?: boolean
    status: number
    readonly flags: number
    nativeErrors: readonly PluginSystemErrorPayload[]
    source?: PluginSource | null
    hasStub?: boolean
    pendingVersion?: string
}

export interface PluginSource {
    repo: string | null
    channel: string
    held: boolean
}

export interface PluginInstallReadyEvent {
    token: string
    manifest: {
        id: string
        name: string
        description: string
        author: string
        version: string
        icon?: string | null
    }
    replaces: string | null
}

export type PluginInstallEvent =
    | {
          error: false
          manifest: PluginManifest
          updated: boolean
          pending: false
      }
    | {
          error: false
          pending: true
          id: string
          version: string
      }
    | { error: PluginSystemErrorPayload }

export interface DependencyProblem {
    id: PluginManifest['id']
    required: string
    installed: string | null
    enabled: boolean
}

export interface PluginStateObject {
    enabled?: boolean
    pendingReload?: boolean
    startedLate?: boolean
    requiredByUser?: boolean
}

export interface PluginSlotStates {
    [slot: string]: {
        [id: PluginManifest['id']]: PluginStateObject
    }
}
