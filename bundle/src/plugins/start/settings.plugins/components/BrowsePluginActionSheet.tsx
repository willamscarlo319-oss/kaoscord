import { getAssetIdByName } from '@kaoscord/assets'
import { ActionSheetActionCreators } from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { useState } from 'react'
import { retargetPluginRef, versionOfChannel } from '../utils/repos'
import { formatRepository } from '../utils/strings'
import { PluginAuthor, PluginInfo } from './PluginCard'
import { IdRow } from './PluginOptionsActionSheet'
import { openPluginRefPickerActionSheet } from './PluginRefPickerActionSheet'
import { openPluginRepositoryPickerActionSheet } from './PluginRepositoryPickerActionSheet'
import { RefPickerRow, RepositoryPickerRow } from './PluginSourceRows'
import type { PluginRef, RepoOffer } from '../utils/repos'
import type { BrowseEntry } from './PluginList'

const { ActionSheet, Button, Stack, TableRowGroup } = Design

const DownloadIcon = getAssetIdByName('DownloadIcon', 'png')!

export interface BrowsePluginActionSheetProps {
    entry: BrowseEntry
    onInstall: (repo: string, ref: PluginRef) => void
    sheetKey: string
}

export default function BrowsePluginActionSheet({
    entry,
    onInstall,
    sheetKey,
}: BrowsePluginActionSheetProps) {
    const [offer, setOffer] = useState<RepoOffer>({
        url: entry.repoUrl,
        name: entry.repoName,
        listing: entry.listing,
    })
    const [ref, setRef] = useState<PluginRef>({
        type: 'channel',
        channel: entry.channel,
        compatible: true,
    })

    const { listing } = offer
    const { id, name } = listing
    const version =
        ref.type === 'version'
            ? ref.version
            : (versionOfChannel(listing, ref.channel) ?? '')

    return (
        <ActionSheet>
            <Stack spacing={24} style={{ paddingTop: 8 }}>
                <PluginInfo
                    info={listing}
                    author={
                        <PluginAuthor
                            pluginName={name}
                            author={listing.author}
                            contributors={listing.contributors}
                        />
                    }
                    actions={
                        <Button
                            size="sm"
                            text="Instalar"
                            icon={DownloadIcon}
                            onPress={() => {
                                ActionSheetActionCreators.hideActionSheet(
                                    sheetKey,
                                )
                                onInstall(offer.url, ref)
                            }}
                        />
                    }
                />
                <TableRowGroup hasIcons title="Origem">
                    <RepositoryPickerRow
                        text={formatRepository(offer.url, offer.name)}
                        onPress={() =>
                            openPluginRepositoryPickerActionSheet({
                                id,
                                name,
                                repo: offer.url,
                                onSelect: picked => {
                                    setOffer(picked)
                                    setRef(r =>
                                        retargetPluginRef(r, picked.listing),
                                    )
                                    return true
                                },
                            })
                        }
                    />
                    <RefPickerRow
                        pluginRef={ref}
                        version={
                            ref.type === 'channel' && ref.compatible
                                ? `até v${version}`
                                : `v${version}`
                        }
                        onPress={() =>
                            openPluginRefPickerActionSheet({
                                id,
                                repo: offer.url,
                                pluginRef: ref,
                                onSelect: picked => {
                                    setRef(picked)
                                    return true
                                },
                            })
                        }
                    />
                </TableRowGroup>
                <TableRowGroup hasIcons title="Avançado">
                    <IdRow id={id} />
                </TableRowGroup>
            </Stack>
        </ActionSheet>
    )
}
