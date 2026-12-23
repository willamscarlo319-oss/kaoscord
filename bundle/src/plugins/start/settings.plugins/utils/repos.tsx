import {
    getInternalPluginMeta,
    isPluginSystemErrorPayload,
    PluginErrorCodes,
    resyncPluginSources,
} from '@kaoscord/plugins/_'
import {
    installFromRepo,
    listRepoPlugins,
    planInstall,
    refreshRepo,
} from '@kaoscord/plugins/_/repositories'
import { formatVersion } from '@kaoscord/plugins/utils'
import { showErrorToast } from './alerts'
import { reloadPrompt } from './reload'
import { messageOf } from './strings'
import { describeIssue } from './updates'
import type { AnyPlugin } from '@kaoscord/plugins/_'
import type {
    InstallPlan,
    InstallPlanAction,
    PlanTarget,
    RepoPluginListing,
    ResolveIssue,
} from '@kaoscord/plugins/_/repositories'

export async function findRepoListing(
    url: string,
    id: string,
    refresh = false,
): Promise<RepoPluginListing | undefined> {
    if (!refresh)
        try {
            return (await listRepoPlugins(url)).find(l => l.id === id)
        } catch {}

    await refreshRepo(url)
    return (await listRepoPlugins(url)).find(l => l.id === id)
}

export function pickChannel(listing: RepoPluginListing, preferred?: string) {
    const { channels } = listing
    if (preferred && preferred in channels) return preferred
    if ('latest' in channels) return 'latest'
    return (
        Object.keys(channels).sort((a, b) => a.localeCompare(b))[0] ?? 'latest'
    )
}

export type PluginRef =
    | {
          type: 'channel'
          channel: string
          compatible?: boolean
      }
    | { type: 'version'; version: string }

export interface RepoOffer {
    url: string
    name: string | null
    listing: RepoPluginListing
}

export const planTargetOf = (repo: string, ref: PluginRef): PlanTarget =>
    ref.type === 'version'
        ? { repo, version: ref.version }
        : { repo, channel: ref.channel, compatible: ref.compatible }

export function installPluginRef(
    id: string,
    repo: string,
    ref: PluginRef,
): Promise<boolean> {
    return installPlugins(
        [id],
        { [id]: planTargetOf(repo, ref) },
        ref.type === 'version'
            ? `As atualizações serão pausadas para ficar na v${ref.version}. Escolha um canal ou ative "Permitir atualizações" para voltar a receber atualizações.`
            : undefined,
    )
}

export async function installPlugins(
    ids: string[],
    targets: Record<string, PlanTarget> = {},
    note?: string,
): Promise<boolean> {
    try {
        const plan = await planAll(ids, targets)

        if (plan.warnings.length)
            showErrorToast(
                plan.warnings.map(describeIssue).join('\n'),
                'PLAN_WARNINGS',
            )

        if (!plan.actions.length) {
            showErrorToast(
                'Os plugins já estão instalados ou não há versões compatíveis.',
                'PLAN_NO_ACTIONS',
            )

            return true
        }

        const { showPluginPlanConfirmAlert } = await import(
            '../components/PluginPlanConfirmAlert'
        )

        const confirmed = await showPluginPlanConfirmAlert({
            ids,
            targets,
            plan,
            note,
        })
        if (!confirmed) return false

        await reloadPrompt.hold(async () => {
            await installFromRepo(confirmed)
            await resyncPluginSources()
        })
        return true
    } catch (e) {
        handlePotentialPlanResolveError(e)
        return false
    }
}

export function handlePotentialPlanResolveError(e: unknown) {
    if (
        isPluginSystemErrorPayload(e) &&
        e.code === PluginErrorCodes.ResolveFailed
    )
        showErrorToast(describeIssue(e.details as ResolveIssue), 'PLAN_ERROR')
    else showErrorToast(messageOf(e), 'PLAN_ERROR')
}

export async function planAll(
    ids: string[],
    targets: Record<string, PlanTarget>,
): Promise<InstallPlan> {
    const plans = await Promise.all(ids.map(id => planInstall(id, { targets })))
    if (plans.length === 1) return plans[0]!

    const actions = new Map<string, InstallPlanAction>()
    for (const { actions: planned } of plans)
        for (const action of planned) {
            const existing = actions.get(action.id)
            if (!existing) {
                actions.set(action.id, action)
                continue
            }

            const candidates: InstallPlanAction['candidates'] = {}
            for (const [repo, versions] of Object.entries(
                existing.candidates,
            )) {
                const other = action.candidates[repo]
                if (!other) continue
                candidates[repo] = Object.fromEntries(
                    Object.entries(versions).filter(([v]) => v in other),
                )
            }

            actions.set(action.id, {
                ...existing,
                dependents: [
                    ...existing.dependents,
                    ...action.dependents.filter(
                        d => !existing.dependents.some(e => e.id === d.id),
                    ),
                ],
                candidates,
            })
        }

    const warnings = [...new Set(plans.flatMap(plan => plan.warnings))]

    return { actions: [...actions.values()], warnings }
}

export function pluginRefOf(plugin: AnyPlugin): PluginRef {
    const { source, pendingVersion } = getInternalPluginMeta(plugin)

    return source?.held
        ? {
              type: 'version',
              version: pendingVersion ?? formatVersion(plugin.manifest.version),
          }
        : {
              type: 'channel',
              channel: source?.channel ?? 'latest',
              compatible: true,
          }
}

export function retargetPluginRef(
    ref: PluginRef,
    listing: RepoPluginListing,
): PluginRef {
    if (ref.type === 'channel')
        return { ...ref, channel: pickChannel(listing, ref.channel) }

    if (ref.version in listing.versions) return ref

    const version = versionOfChannel(listing, pickChannel(listing))
    return version
        ? { type: 'version', version }
        : { type: 'channel', channel: pickChannel(listing), compatible: true }
}

export function versionOfChannel(
    listing: RepoPluginListing,
    channel: string,
): string | undefined {
    return listing.channels[channel] ?? listing.order[0]
}
