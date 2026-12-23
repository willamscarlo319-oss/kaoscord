import type { PluginVersion } from '@kaoscord/plugins/types'

export const formatVersion = (version: PluginVersion) =>
    version.nums.join('.') + (version.label ? `-${version.label}` : '')

export interface PluginContributor {
    name: string
    ids: string[]
    links: PluginContributorLink[]
}

export interface PluginContributorLink {
    url: string
    label?: string
}

export interface PluginContributorInput {
    name: string
    id?: string
    links?: { url: string; title?: string }[]
}

export function formatPluginContributor(
    contributor: PluginContributorInput | string,
): string {
    if (typeof contributor === 'string') return contributor

    const { name, id, links = [] } = contributor
    let formatted = name.trim()
    if (id !== undefined) formatted += ` <${id}>`
    for (const { url, title } of links)
        formatted += title === undefined ? ` (${url})` : ` (${url} "${title}")`
    return formatted
}

const ContributorEntryRegex =
    /^(?:<(\d{17,20})>|\(((?:https?:\/\/|mailto:)[^()\s]+)(?:\s+"([^"()]+)")?\))\s*/i

export function parsePluginContributor(
    contributor: string,
): PluginContributor | null {
    const start = contributor.search(/[<(]/)
    const name = (
        start === -1 ? contributor : contributor.slice(0, start)
    ).trim()
    if (!name) return null

    const ids: string[] = []
    const links: PluginContributorLink[] = []

    if (start !== -1) {
        let rest = contributor.slice(start)

        while (rest) {
            const match = ContributorEntryRegex.exec(rest)
            if (!match) return null

            const [entry, id, url, label] = match
            if (id) {
                if (links.length) return null
                ids.push(id)
            } else links.push({ url: url!, label })

            rest = rest.slice(entry.length)
        }
    }

    return { name, ids, links }
}

export const getPluginContributorName = (contributor: string) =>
    parsePluginContributor(contributor)?.name ?? contributor
