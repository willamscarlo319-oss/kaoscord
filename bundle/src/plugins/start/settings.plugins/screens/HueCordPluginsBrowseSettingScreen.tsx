import { getAssetIdByName } from '@kaoscord/assets'
import { styles } from '@kaoscord/components/_'
import Page from '@kaoscord/components/Page'
import SearchInput from '@kaoscord/components/SearchInput'
import { ActionSheetActionCreators } from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { getInternalPluginMeta, pEmitter, pList } from '@kaoscord/plugins/_'
import {
    listRepoPlugins,
    listRepos,
    refreshAllRepos,
} from '@kaoscord/plugins/_/repositories'
import { debounce, noop } from '@kaoscord/utils/callback'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { belongsOnPage, usePluginClaimsVersion } from '../claims'
import LanguageToggle from '../components/LanguageToggle'
import { BrowsePluginMasonryFlashList } from '../components/PluginList'
import PluginTooltipsProvider from '../components/TooltipProvider'
import { localize } from '../utils/language'
import { markFreshPlugins, usePluginLanguage } from '../utils/preferences'
import { installPluginRef, pickChannel, versionOfChannel } from '../utils/repos'
import type { AnyPlugin, InternalPluginMeta } from '@kaoscord/plugins/_'
import type { RepoPluginListing } from '@kaoscord/plugins/_/repositories'
import type { BrowsePageProps, PluginMatchInfo } from '../api'
import type { BrowseSortKey } from '../components/BrowseFilterAndSortActionSheet'
import type { BrowseEntry } from '../components/PluginList'
import type { PluginRef, RepoOffer } from '../utils/repos'

const { Stack, IconButton, LayerScope } = Design

const FiltersHorizontalIcon = getAssetIdByName('FiltersHorizontalIcon', 'png')!

const SearchDebounceTime = 100

export default function KaosCordPluginsBrowseSettingScreen() {
    return <BrowsePage />
}

export function BrowsePage(props: Partial<BrowsePageProps>) {
    return (
        <LayerScope>
            <PluginTooltipsProvider>
                <Page spacing={16} inset={false}>
                    <Screen {...props} />
                </Page>
            </PluginTooltipsProvider>
        </LayerScope>
    )
}

function matchInfoOfListing(listing: RepoPluginListing): PluginMatchInfo {
    const version = versionOfChannel(listing, pickChannel(listing))
    const dependencies: PluginMatchInfo['dependencies'] = {}
    for (const [id, { optional }] of Object.entries(
        (version && listing.versions[version]?.dependencies) || {},
    ))
        dependencies[id] = { optional }

    const { id, name, description, author } = listing
    return {
        id,
        name,
        description,
        author,
        dependencies,
        library: listing.library === true,
    }
}

interface BrowseGroup {
    id: string
    offers: RepoOffer[]
    installed?: readonly [AnyPlugin, InternalPluginMeta]
}

function toEntry(
    group: BrowseGroup,
    offer: RepoOffer,
    fresh: ReadonlySet<string>,
): BrowseEntry {
    const { listing } = offer
    const channel = pickChannel(listing)
    const version = versionOfChannel(listing, channel) ?? ''

    return {
        key: group.id,
        listing,
        repoUrl: offer.url,
        repoName: offer.name,
        version,
        channel,
        size: listing.versions[version]?.size ?? 0,
        installed: group.installed,
        fresh: fresh.has(group.id),
    }
}

function compareNames(a: BrowseEntry, b: BrowseEntry) {
    return a.listing.name.localeCompare(b.listing.name, undefined, {
        sensitivity: 'base',
    })
}

const Sorts: Record<BrowseSortKey, (a: BrowseEntry, b: BrowseEntry) => number> =
    {
        name: compareNames,
        size: (a, b) => a.size - b.size || compareNames(a, b),
    }

function Screen({ match, empty }: Partial<BrowsePageProps>) {
    const [groups, setGroups] = useState<BrowseGroup[]>([])
    const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set())
    const language = usePluginLanguage()

    const claimsVersion = usePluginClaimsVersion()

    const [preinstalled] = useState(() => new Set(pList.keys()))

    const [search, setSearch] = useState('')
    const debouncedSetSearch = useCallback(
        debounce(setSearch, SearchDebounceTime),
        [],
    )

    const [excluded, setExcluded] = useState<string[]>([])
    const [sort, setSort] = useState<BrowseSortKey>('name')
    const [reverse, setReverse] = useState(false)

    const hasFilter = useMemo(
        () => excluded.length > 0 || sort !== 'name' || reverse,
        [excluded, sort, reverse],
    )

    // biome-ignore lint/correctness/useExhaustiveDependencies: claimsVersion changes when claims do, which belongsOnPage reads
    const load = useCallback(async () => {
        const repos = (await listRepos()).filter(
            repo => !repo.internal && repo.enabled,
        )

        const listings = await Promise.all(
            repos.map(repo => listRepoPlugins(repo.url).catch(() => [])),
        )

        const byId = new Map<string, BrowseGroup>()
        repos.forEach((repo, i) => {
            for (const listing of listings[i]!) {
                if (
                    preinstalled.has(listing.id) ||
                    !belongsOnPage(matchInfoOfListing(listing), match)
                )
                    continue

                let group = byId.get(listing.id)
                if (!group) {
                    const plugin = pList.get(listing.id)
                    group = {
                        id: listing.id,
                        offers: [],
                        installed: plugin
                            ? [plugin, getInternalPluginMeta(plugin)]
                            : undefined,
                    }
                    byId.set(listing.id, group)
                }

                group.offers.push({ url: repo.url, name: repo.name, listing })
            }
        })

        setGroups([...byId.values()])
        if (listings.some(list => list.length))
            setFresh(new Set(markFreshPlugins(listings.flat().map(l => l.id))))
    }, [preinstalled, match, claimsVersion])

    useEffect(() => {
        load()
        refreshAllRepos().then(load, noop)
    }, [load])

    useEffect(() => {
        const handleUpdate = () => load()

        pEmitter.on('register', handleUpdate)
        pEmitter.on('unregister', handleUpdate)

        return () => {
            pEmitter.off('register', handleUpdate)
            pEmitter.off('unregister', handleUpdate)
        }
    }, [load])

    const install = useCallback(
        async (id: string, repo: string, ref: PluginRef) => {
            await installPluginRef(id, repo, ref)
            load()
        },
        [load],
    )

    const repos = useMemo(() => {
        const seen = new Map<string, string | null>()
        for (const group of groups)
            for (const offer of group.offers)
                if (!seen.has(offer.url)) seen.set(offer.url, offer.name)

        return [...seen].map(([url, name]) => ({ url, name }))
    }, [groups])

    const visible = useMemo(() => {
        const query = search.toLowerCase()

        const result = groups.flatMap(group => {
            const offer = group.offers.find(o => !excluded.includes(o.url))
            if (!offer) return []

            const entry = toEntry(group, offer, fresh)
            if (!query) return [entry]

            const { listing } = entry
            const shown = localize(listing, language)
            return [
                shown.name,
                shown.description,
                listing.name,
                listing.description,
                listing.author,
                listing.id,
            ].some(text => text.toLowerCase().includes(query))
                ? [entry]
                : []
        })

        result.sort(Sorts[sort])
        if (reverse) result.reverse()

        return result
    }, [groups, excluded, search, sort, reverse, fresh, language])

    return (
        <>
            <Stack direction="horizontal">
                <View style={styles.grow}>
                    <SearchInput
                        onChange={debouncedSetSearch}
                        size="md"
                        clearable
                    />
                </View>
                <IconButton
                    icon={FiltersHorizontalIcon}
                    variant={hasFilter ? 'primary' : 'tertiary'}
                    onPress={() =>
                        ActionSheetActionCreators.openLazy(
                            import(
                                '../components/BrowseFilterAndSortActionSheet'
                            ),
                            'browse-filter-and-sort',
                            {
                                repos,
                                checked: repos
                                    .map(repo => repo.url)
                                    .filter(url => !excluded.includes(url)),
                                setChecked: (urls: string[]) =>
                                    setExcluded(
                                        repos
                                            .map(repo => repo.url)
                                            .filter(url => !urls.includes(url)),
                                    ),
                                sort,
                                setSort,
                                reverse,
                                setReverse,
                            },
                        )
                    }
                />
            </Stack>
            <Stack direction="horizontal" spacing={8}>
                <LanguageToggle />
            </Stack>
            <BrowsePluginMasonryFlashList
                entries={visible}
                onInstall={install}
                empty={empty}
            />
        </>
    )
}
