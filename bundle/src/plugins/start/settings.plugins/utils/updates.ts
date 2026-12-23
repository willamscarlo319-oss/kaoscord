import { pList, resyncPluginSources } from '@kaoscord/plugins/_'
import {
    breakingIssuesOf,
    listRepos,
    listUpdates,
    refreshAllRepos,
    selectSafeUpdates,
    updatePlugins,
} from '@kaoscord/plugins/_/repositories'
import { noop } from '@kaoscord/utils/callback'
import { createStore } from 'zustand/vanilla'
import { api } from '..'
import { showErrorToast } from './alerts'
import { messageOf } from './strings'
import type {
    PluginUpdate,
    ResolveIssue,
} from '@kaoscord/plugins/_/repositories'

export interface UpdatesState {
    updates: PluginUpdate[] | null
    repoNames: Record<string, string | null>
    selected: ReadonlySet<string>
    checking: boolean
    installing: boolean
}

export const updatesStore = createStore<UpdatesState>(() => ({
    updates: null,
    repoNames: {},
    selected: new Set(),
    checking: false,
    installing: false,
}))

export async function loadUpdates(refresh: boolean): Promise<boolean> {
    updatesStore.setState({ checking: true })
    try {
        let refreshed = true
        if (refresh) {
            const { errors } = await refreshAllRepos()
            refreshed = !errors.length
            if (refreshed)
                await api.jsonStorage.set({ lastUpdateCheck: Date.now() })
            else
                showErrorToast(
                    errors
                        .map(e => `${e.url}: ${messageOf(e.error)}`)
                        .join('\n'),
                    'REFRESH_ERROR',
                )
        }

        const [updates, repos] = await Promise.all([listUpdates(), listRepos()])
        updatesStore.setState({
            updates,
            repoNames: Object.fromEntries(
                repos.map(repo => [repo.url, repo.name]),
            ),
            selected: selectSafeUpdates(updates),
        })

        return refreshed
    } finally {
        updatesStore.setState({ checking: false })
    }
}

export function toggleUpdate(id: string) {
    const selected = new Set(updatesStore.getState().selected)
    if (!selected.delete(id)) selected.add(id)
    updatesStore.setState({ selected })
}

export async function installSelectedUpdates() {
    updatesStore.setState({ installing: true })
    try {
        const result = await updatePlugins(updatesStore.getState().selected)
        await resyncPluginSources().catch(noop)
        await loadUpdates(false).catch(e =>
            showErrorToast(messageOf(e), 'LOAD_UPDATES_ERROR'),
        )
        return result
    } finally {
        updatesStore.setState({ installing: false })
    }
}

export const nameOf = (id: string) => pList.get(id)?.manifest.name ?? id

export function describeIssue(issue: ResolveIssue): string {
    switch (issue.type) {
        case 'breaks':
            return `Quebra ${nameOf(issue.dependent)}, que precisa de ${nameOf(issue.id)} ${issue.range}.${issue.fixedBy ? ' Selecione a atualização dele para resolver isso.' : ''}`
        case 'conflict':
            return `${nameOf(issue.dependent)} v${issue.dependentVersion} precisa de ${nameOf(issue.id)} ${issue.range}, mas recebe a v${issue.version}.`
        case 'unresolved': {
            const name = nameOf(issue.id)
            const problem =
                issue.reason === 'held'
                    ? `${name} está pausado na v${issue.installed}, mas é preciso ${issue.range}. Retome as atualizações dele primeiro.`
                    : issue.reason === 'target'
                      ? `${issue.detail}`
                      : `Nenhuma versão de ${name} que atenda a ${issue.range} está disponível`
            return issue.optional
                ? `Pula o opcional ${name}. ${problem}`
                : problem
        }
        case 'unavailable':
            return issue.version
                ? `A versão ${issue.version} não está disponível`
                : 'Não está disponível no repositório'
        case 'held':
            return `As atualizações estão pausadas na v${issue.version}. Ative "Permitir atualizações" para atualizar.`
        case 'downgrade':
            return `Volta da v${issue.from} para a v${issue.to}`
        case 'upToDate':
            return 'Já está atualizado'
    }
}

export function updateNotesOf(
    update: PluginUpdate,
    selected: ReadonlySet<string>,
): UpdateNote[] {
    const warn = (issue: ResolveIssue): UpdateNote => ({
        text: describeIssue(issue),
        warning: true,
    })

    if (update.blocker) return [warn(update.blocker)]

    const notes = breakingIssuesOf(update, selected).map(warn)

    for (const issue of update.warnings)
        if (issue.type !== 'breaks' && issue.type !== 'conflict')
            notes.push(warn(issue))

    if (update.channelVersion)
        notes.push({
            text: `A v${update.channelVersion} do canal ${update.channel} não pode ser usada com a sua configuração, então a atualização vai para a v${update.available}.`,
            warning: false,
        })

    for (const action of update.includes)
        notes.push({
            text: action.replaces
                ? `Também atualiza ${nameOf(action.id)} para a v${action.version}.`
                : `Também instala ${nameOf(action.id)} v${action.version}.`,
            warning: false,
        })

    return notes
}

export interface UpdateNote {
    text: string
    warning: boolean
}

export const updateSizeOf = (update: PluginUpdate) =>
    update.includes.reduce((total, action) => total + action.size, update.size)
