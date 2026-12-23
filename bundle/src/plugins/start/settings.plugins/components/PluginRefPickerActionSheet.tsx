import { SheetHeader } from '@kaoscord/components'
import { ActionSheetActionCreators } from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { BottomSheet as Gorhom } from '@kaoscord/externals/gorhom'
import { ReactNativeSafeAreaContext } from '@kaoscord/externals/react-native-safe-area-context'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { showErrorToast } from '../utils/alerts'
import { findRepoListing } from '../utils/repos'
import { messageOf } from '../utils/strings'
import { ChannelRadioGroup, VersionRadioGroup } from './PluginSourceRadioGroups'
import RefreshButton from './RefreshButton'
import type { RepoPluginListing } from '@kaoscord/plugins/_/repositories'
import type { ReactNode } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import type { PluginRef } from '../utils/repos'

const {
    BottomSheet,
    SegmentedControlPages,
    Stack,
    Tabs,
    Text,
    createStyles,
    useSegmentedControlState,
} = Design

export interface PluginRefPickerActionSheetProps {
    id: string
    repo: string
    pluginRef: PluginRef
    onSelect: (ref: PluginRef) => Promise<boolean> | boolean
}

const ChannelsTab = 0
const VersionsTab = 1

export default function PluginRefPickerActionSheet({
    id,
    repo,
    pluginRef,
    onSelect,
}: PluginRefPickerActionSheetProps) {
    const [selected, setSelected] = useState(pluginRef)
    const [listing, setListing] = useState<RepoPluginListing | null>()
    const [loading, setLoading] = useState(false)
    const busy = useRef(false)
    const [pageWidth, setPageWidth] = useState(0)

    const load = useCallback(
        async (refresh: boolean) => {
            setLoading(true)
            try {
                setListing((await findRepoListing(repo, id, refresh)) ?? null)
            } catch (e) {
                showErrorToast(messageOf(e), 'LISTING_ERROR')
                if (!refresh) setListing(null)
            } finally {
                setLoading(false)
            }
        },
        [repo, id],
    )

    useEffect(() => {
        load(false)
    }, [load])

    const onLayout = useCallback(
        (e: LayoutChangeEvent) => setPageWidth(e.nativeEvent.layout.width),
        [],
    )

    const items = useMemo(() => {
        if (!listing) return []

        const select = (ref: PluginRef) => {
            if (busy.current) return

            busy.current = true
            Promise.resolve(onSelect(ref))
                .then(picked => {
                    if (picked) setSelected(ref)
                })
                .finally(() => {
                    busy.current = false
                })
        }

        const channels = Object.keys(listing.channels)
        const versions = Object.keys(listing.versions)

        return [
            {
                id: 'channels',
                label: 'Canais',
                count: channels.length,
                page: (
                    <RefPage empty="Nenhum canal neste repositório.">
                        {channels.length > 0 && (
                            <Stack spacing={16}>
                                {[true, false].map(compatible => (
                                    <ChannelRadioGroup
                                        key={String(compatible)}
                                        compatible={compatible}
                                        listing={listing}
                                        value={
                                            selected.type === 'channel' &&
                                            Boolean(selected.compatible) ===
                                                compatible
                                                ? selected.channel
                                                : null
                                        }
                                        onChange={channel =>
                                            select({
                                                type: 'channel',
                                                channel,
                                                compatible,
                                            })
                                        }
                                    />
                                ))}
                            </Stack>
                        )}
                    </RefPage>
                ),
            },
            {
                id: 'versions',
                label: 'Versões',
                count: versions.length,
                page: (
                    <RefPage empty="Nenhuma versão neste repositório.">
                        {versions.length > 0 && (
                            <VersionRadioGroup
                                listing={listing}
                                value={
                                    selected.type === 'version'
                                        ? selected.version
                                        : null
                                }
                                onChange={version =>
                                    select({ type: 'version', version })
                                }
                            />
                        )}
                    </RefPage>
                ),
            },
        ]
    }, [listing, selected, onSelect])

    const state = useSegmentedControlState({
        items,
        pageWidth,
        defaultIndex: selected.type === 'version' ? VersionsTab : ChannelsTab,
    })
    const styles_ = useStyles()

    return (
        <BottomSheet
            scrollable
            header={
                <SheetHeader
                    title="Escolha um canal ou uma versão"
                    action={
                        <RefreshButton
                            loading={loading}
                            onPress={() => load(true)}
                        />
                    }
                />
            }
        >
            {items.length ? (
                <View style={styles_.body} onLayout={onLayout}>
                    <View>
                        <Tabs state={state} />
                    </View>
                    <SegmentedControlPages state={state} />
                </View>
            ) : (
                listing === null && (
                    <RefPage empty="Este repositório não oferece mais este plugin." />
                )
            )}
        </BottomSheet>
    )
}

function RefPage({ children, empty }: { children?: ReactNode; empty: string }) {
    const styles_ = useStyles()
    const { bottom } = ReactNativeSafeAreaContext.useSafeAreaInsets()

    return (
        <Gorhom.BottomSheetScrollView
            style={styles_.page}
            contentContainerStyle={[
                styles_.pageContent,
                { paddingBottom: 16 + bottom },
            ]}
        >
            {children || (
                <Text variant="text-md/medium" color="text-muted">
                    {empty}
                </Text>
            )}
        </Gorhom.BottomSheetScrollView>
    )
}

const useStyles = createStyles({
    body: {
        flex: 1,
        gap: 20,
        paddingTop: 8,
    },
    page: {
        flex: 1,
    },
    pageContent: {
        marginHorizontal: 16,
    },
})

export function openPluginRefPickerActionSheet(
    props: PluginRefPickerActionSheetProps,
) {
    ActionSheetActionCreators.openLazy(
        Promise.resolve({ default: PluginRefPickerActionSheet }),
        'KAOSCORD_PLUGIN_REF_PICKER',
        props,
        'stack',
    )
}
