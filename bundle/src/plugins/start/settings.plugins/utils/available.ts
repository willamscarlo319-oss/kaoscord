import type { RepoPluginListing } from '@kaoscord/plugins/_/repositories'
import type { AvailablePlugin, PluginMatch } from '../api'

function latestOf(listing: RepoPluginListing) {
    const version = listing.channels.latest ?? listing.order[0]
    return version ? listing.versions[version] : undefined
}

export function availablePlugins(
    repos: RepoPluginListing[][],
    isInstalled: (id: string) => boolean,
    match: PluginMatch,
): AvailablePlugin[] {
    const seen = new Set<string>()
    const result: AvailablePlugin[] = []

    for (const listings of repos)
        for (const listing of listings) {
            if (seen.has(listing.id) || isInstalled(listing.id)) continue
            seen.add(listing.id)

            const latest = latestOf(listing)
            const dependencies = Object.fromEntries(
                Object.entries(latest?.dependencies ?? {}).map(
                    ([id, { optional }]) => [id, { optional }],
                ),
            )
            if (
                !match({
                    id: listing.id,
                    name: listing.name,
                    description: listing.description,
                    author: listing.author,
                    dependencies,
                    library: listing.library === true,
                })
            )
                continue

            result.push({
                id: listing.id,
                name: listing.name,
                description: listing.description,
                size: latest?.size,
            })
        }

    return result
}
