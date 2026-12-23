import { SheetHeader } from '@kaoscord/components'
import { ActionSheetActionCreators } from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { ReactNativeSafeAreaContext } from '@kaoscord/externals/react-native-safe-area-context'
import { listRepos } from '@kaoscord/plugins/_/repositories'
import { useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { showErrorToast } from '../utils/alerts'
import { findRepoListing } from '../utils/repos'
import { messageOf } from '../utils/strings'
import { RepositoryRadioGroup } from './PluginSourceRadioGroups'
import RefreshButton from './RefreshButton'
import type { RepoOffer } from '../utils/repos'

const { BottomSheet, TableRowGroup, TableRow, createStyles } = Design

export interface PluginRepositoryPickerActionSheetProps {
    id: string
    name: string
    repo: string | null
    onSelect: (offer: RepoOffer) => Promise<boolean> | boolean
}

export default function PluginRepositoryPickerActionSheet({
    id,
    name,
    repo,
    onSelect,
}: PluginRepositoryPickerActionSheetProps) {
    const [selected, setSelected] = useState(repo)
    const [offers, setOffers] = useState<RepoOffer[] | null>(null)
    const [loading, setLoading] = useState(false)
    const busy = useRef(false)
    const styles_ = useStyles()
    const { bottom } = ReactNativeSafeAreaContext.useSafeAreaInsets()

    const load = useCallback(
        async (refresh: boolean) => {
            setLoading(true)
            try {
                const repos = (await listRepos()).filter(
                    r => r.enabled && !r.internal,
                )
                const errors: string[] = []

                const listings = await Promise.all(
                    repos.map(repo =>
                        findRepoListing(repo.url, id, refresh).catch(e => {
                            errors.push(
                                `${repo.name ?? repo.url}: ${messageOf(e)}`,
                            )
                        }),
                    ),
                )

                if (refresh && errors.length)
                    showErrorToast(errors.join('\n'), 'REFRESH_ERROR')

                const names = new Map(
                    (await listRepos()).map(r => [r.url, r.name]),
                )

                setOffers(
                    repos.flatMap((repo, i) => {
                        const listing = listings[i]
                        return listing
                            ? [
                                  {
                                      url: repo.url,
                                      name: names.get(repo.url) ?? repo.name,
                                      listing,
                                  },
                              ]
                            : []
                    }),
                )
            } catch (e) {
                showErrorToast(messageOf(e), 'REFRESH_ERROR')
            } finally {
                setLoading(false)
            }
        },
        [id],
    )

    useEffect(() => {
        load(false)
    }, [load])

    return (
        <BottomSheet
            header={
                <SheetHeader
                    title="Escolha um repositório"
                    action={
                        <RefreshButton
                            loading={loading}
                            onPress={() => load(true)}
                        />
                    }
                />
            }
        >
            <View style={[styles_.body, { paddingBottom: 16 + bottom }]}>
                {offers?.length ? (
                    <RepositoryRadioGroup
                        title={`Repositórios que oferecem ${name}`}
                        repos={offers}
                        value={selected}
                        onChange={url => {
                            const offer = offers.find(o => o.url === url)
                            if (busy.current || !offer) return

                            busy.current = true
                            Promise.resolve(onSelect(offer))
                                .then(picked => {
                                    if (picked) setSelected(offer.url)
                                })
                                .finally(() => {
                                    busy.current = false
                                })
                        }}
                    />
                ) : (
                    offers && (
                        <TableRowGroup>
                            <TableRow
                                label="Nenhum repositório oferece este plugin"
                                subLabel="Adicione um repositório que o ofereça ou atualize para verificar de novo."
                            />
                        </TableRowGroup>
                    )
                )}
            </View>
        </BottomSheet>
    )
}

const useStyles = createStyles({
    body: {
        paddingHorizontal: 16,
        paddingTop: 8,
    },
})

export function openPluginRepositoryPickerActionSheet(
    props: PluginRepositoryPickerActionSheetProps,
) {
    ActionSheetActionCreators.openLazy(
        Promise.resolve({ default: PluginRepositoryPickerActionSheet }),
        'KAOSCORD_PLUGIN_REPOSITORY_PICKER',
        props,
        'stack',
    )
}
