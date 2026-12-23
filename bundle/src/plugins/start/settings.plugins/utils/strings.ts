import {
    getInternalPluginMeta,
    isPluginPendingUpdate,
    isPluginSystemErrorPayload,
} from '@kaoscord/plugins/_'
import { listRepos } from '@kaoscord/plugins/_/repositories'
import { formatVersion } from '@kaoscord/plugins/utils'
import { noop } from '@kaoscord/utils/callback'
import { useEffect, useState } from 'react'
import type { AnyPlugin } from '@kaoscord/plugins/_'

export const pluralize = (count: number, singular: string, plural: string) =>
    `${count} ${count === 1 ? singular : plural}`

export const formatRepository = (url: string, name: string | null) =>
    name ? `${name} (${url})` : url

export function versionTextOf(plugin: AnyPlugin) {
    const running = formatVersion(plugin.manifest.version)
    const installed = getInternalPluginMeta(plugin).pendingVersion
    if (installed && installed !== running)
        return `v${running} \u2192 v${installed} após recarregar`
    return `v${running}${isPluginPendingUpdate(plugin) ? ' (atualização pendente até recarregar)' : ''}`
}

export function useRepositoryText(repo: string | null, builtIn: boolean) {
    const [name, setName] = useState<string | null>(null)

    useEffect(() => {
        setName(null)
        if (!repo) return
        listRepos().then(repos => {
            setName(repos.find(r => r.url === repo)?.name ?? null)
        }, noop)
    }, [repo])

    if (repo) return formatRepository(repo, name)
    return builtIn ? 'Integrado' : 'Instalado manualmente'
}

export function messageOf(e: unknown) {
    if (e instanceof Error) return e.message
    if (isPluginSystemErrorPayload(e)) return e.message
    return String(e)
}

export function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
