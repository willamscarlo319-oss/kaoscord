import { TypedEventEmitter } from '@kaoscord/discord/common/utils'
import { registerJSMethod } from '@kaoscord/modules/native'
import { callPluginSystemMethod } from './native'
import type { PluginLocalizedText } from '../types'
import type { PluginSource } from '.'

export interface DownloadProgressEvent {
    id: string
    version: string
    repo: string
    received: number
    total: number
    index: number
    count: number
}

export interface RepoStateEvent {
    url: string
    state: 'refreshing' | 'ready' | 'error'
    error?: string
}

export const repoEvents = new TypedEventEmitter<{
    downloadProgress: [DownloadProgressEvent]
    repoState: [RepoStateEvent]
}>()

export function registerRepositoryEvents() {
    registerJSMethod(
        'kaoscord.plugins.events.downloadProgress',
        (event: DownloadProgressEvent) => {
            repoEvents.emit('downloadProgress', event)
        },
    )

    registerJSMethod(
        'kaoscord.plugins.events.repoStateUpdate',
        (event: RepoStateEvent) => {
            repoEvents.emit('repoState', event)
        },
    )
}

export interface Repo {
    url: string
    enabled: boolean
    internal: boolean
    name: string | null
    description: string | null
    icon: string | null
}

export interface RepoConfigEntry {
    url: string
    enabled?: boolean
}

export function listRepos(): Promise<Repo[]> {
    return callPluginSystemMethod('kaoscord.plugins.repos.list', [])
}

export function setRepos(config: RepoConfigEntry[]): Promise<null> {
    return callPluginSystemMethod('kaoscord.plugins.repos.set', [config])
}

export function refreshRepo(url: string): Promise<Repo> {
    return callPluginSystemMethod('kaoscord.plugins.repos.refresh', [url])
}

export async function refreshAllRepos(): Promise<{
    refreshed: Repo[]
    errors: { url: string; error: unknown }[]
}> {
    const repos = await listRepos()
    const refreshed: Repo[] = []
    const errors: { url: string; error: unknown }[] = []

    await Promise.all(
        repos
            .filter(repo => !repo.internal && repo.enabled)
            .map(repo =>
                refreshRepo(repo.url).then(
                    result => {
                        refreshed.push(result)
                    },
                    error => {
                        errors.push({ url: repo.url, error })
                    },
                ),
            ),
    )

    return { refreshed, errors }
}

export interface RepoPluginListing {
    id: string
    name: string
    description: string
    author: string
    contributors?: string[]
    icon: string | null
    i18n?: Record<string, PluginLocalizedText>
    library?: boolean
    channels: Record<string, string>
    order: string[]
    versions: Record<
        string,
        {
            url: string | null
            sha256: string | null
            size: number
            dependencies: Record<
                string,
                {
                    version: string
                    optional: boolean
                }
            >
        }
    >
}

export interface InstallPlanAction {
    id: string
    version: string
    url: string
    sha256: string
    size: number
    repo: string
    channel: string
    hold: boolean | null
    replaces: string | null
    channelVersion: string | null
    dependents: {
        id: string
        optional: boolean
        range: string
    }[]
    candidates: Record<string, Record<string, VersionCandidate>>
}

export interface VersionCandidate {
    breaks: string[]
}

export interface InstallPlan {
    actions: InstallPlanAction[]
    warnings: ResolveIssue[]
}

export type ResolveIssue = { message: string } & (
    | {
          type: 'upToDate'
          id: string
          version: string
      }
    | { type: 'downgrade'; id: string; from: string; to: string }
    | {
          type: 'breaks'
          id: string
          version: string
          dependent: string
          range: string
          fixedBy: string | null
      }
    | {
          type: 'conflict'
          id: string
          version: string
          dependent: string
          dependentVersion: string
          range: string
      }
    | {
          type: 'unresolved'
          id: string
          dependent: string
          dependentVersion: string
          range: string
          optional: boolean
          reason: 'unavailable' | 'held' | 'target'
          installed: string | null
          detail: string | null
      }
    | {
          type: 'held'
          id: string
          version: string
      }
    | {
          type: 'unavailable'
          id: string
          version: string | null
      }
)

export interface PluginUpdate {
    id: string
    installed: string
    available: string
    channel: string
    channelVersion: string | null
    repo: string
    size: number
    includes: {
        id: string
        version: string
        replaces: string | null
        size: number
    }[]
    warnings: ResolveIssue[]
    blocker: ResolveIssue | null
}

export function listRepoPlugins(url: string): Promise<RepoPluginListing[]> {
    return callPluginSystemMethod('kaoscord.plugins.repos.listPlugins', [url])
}

export interface PlanTarget {
    repo?: string
    channel?: string
    compatible?: boolean
    version?: string
}

export interface PlanOptions {
    targets?: Record<string, PlanTarget>
    repos?: string[]
    skipMissingOptionals?: boolean
}

export function planInstall(
    id: string,
    options?: PlanOptions,
): Promise<InstallPlan> {
    return callPluginSystemMethod('kaoscord.plugins.planInstall', [
        id,
        options ?? null,
    ])
}

export function setPluginHeld(
    id: string,
    held: boolean,
): Promise<PluginSource> {
    return callPluginSystemMethod('kaoscord.plugins.setHeld', [id, held])
}

export function installFromRepo(plan: InstallPlan): Promise<{
    installed: string[]
    pending: string[]
    skipped: string[]
}> {
    return callPluginSystemMethod('kaoscord.plugins.install', [plan])
}

export function listUpdates(): Promise<PluginUpdate[]> {
    return callPluginSystemMethod('kaoscord.plugins.listUpdates', [])
}

export function breakingIssuesOf(
    update: PluginUpdate,
    selected: ReadonlySet<string>,
): ResolveIssue[] {
    return update.warnings.filter(
        issue =>
            issue.type === 'conflict' ||
            (issue.type === 'breaks' &&
                !(issue.fixedBy && selected.has(issue.fixedBy))),
    )
}

export function selectSafeUpdates(updates: PluginUpdate[]): Set<string> {
    const selected = new Set(updates.filter(u => !u.blocker).map(u => u.id))

    let changed = true
    while (changed) {
        changed = false
        for (const update of updates)
            if (
                selected.has(update.id) &&
                breakingIssuesOf(update, selected).length
            ) {
                selected.delete(update.id)
                changed = true
            }
    }

    return selected
}

export async function updatePlugins(ids: Iterable<string>): Promise<{
    installed: string[]
    pending: string[]
    errors: { id: string; error: unknown }[]
}> {
    const installed: string[] = []
    const pending: string[] = []
    const errors: { id: string; error: unknown }[] = []

    await Promise.all(
        [...ids].map(async id => {
            try {
                const plan = await planInstall(id, {
                    skipMissingOptionals: true,
                })
                const result = await installFromRepo(plan)
                installed.push(...result.installed)
                pending.push(...result.pending)
            } catch (error) {
                errors.push({ id, error })
            }
        }),
    )

    return { installed, pending, errors }
}

export async function updateAllPlugins() {
    return updatePlugins(selectSafeUpdates(await listUpdates()))
}

declare module '@kaoscord/modules/native' {
    interface NativeMethods {
        'kaoscord.plugins.repos.list': [[], Repo[]]
        'kaoscord.plugins.repos.set': [[config: RepoConfigEntry[]], null]
        'kaoscord.plugins.repos.refresh': [[url: string], Repo]
        'kaoscord.plugins.repos.listPlugins': [
            [url: string],
            RepoPluginListing[],
        ]
        'kaoscord.plugins.listUpdates': [[], PluginUpdate[]]
        'kaoscord.plugins.planInstall': [
            [id: string, options: PlanOptions | null],
            InstallPlan,
        ]
        'kaoscord.plugins.install': [
            [plan: InstallPlan],
            { installed: string[]; pending: string[]; skipped: string[] },
        ]
        'kaoscord.plugins.setHeld': [[id: string, held: boolean], PluginSource]
    }
}
