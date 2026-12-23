import { styles } from '@kaoscord/components/_'
import { Design } from '@kaoscord/discord/design'
import { ReactNativeSafeAreaContext } from '@kaoscord/externals/react-native-safe-area-context'
import { FlashList } from '@shopify/flash-list'
import { useMemo } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { buildPluginRows } from '../utils/overview'
import {
    BrowsePluginCard,
    InstalledPluginCard,
    PLUGIN_CARD_HALF_GUTTER,
    PluginCard,
} from './PluginCard'
import { useHidePluginTooltips } from './TooltipProvider'
import type { AnyPlugin, InternalPluginMeta } from '@kaoscord/plugins/_'
import type { RepoPluginListing } from '@kaoscord/plugins/_/repositories'
import type { FlashListProps } from '@shopify/flash-list'
import type { PluginRef } from '../utils/repos'
import type { PluginCardProps, PluginInfoData } from './PluginCard'

const { Stack, Text } = Design

const gutterCompensation = { margin: -PLUGIN_CARD_HALF_GUTTER }

const MaintainVisibleContentPosition = { disabled: true }

export interface PluginCardData extends PluginInfoData {
    id: string
}

export const pluginCardDataOf = ({ manifest }: AnyPlugin): PluginCardData => ({
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    icon: manifest.icon,
    i18n: manifest.i18n,
})

export type PluginCardExtras = Omit<PluginCardProps, 'info'>

export function PluginFlashList({
    plugins,
    onContentSizeChange,
    contentContainerStyle,
    ListEmptyComponent,
    extrasOf,
}: {
    plugins: PluginCardData[]
    extrasOf?: (plugin: PluginCardData) => PluginCardExtras
} & Pick<
    FlashListProps<PluginCardData>,
    'onContentSizeChange' | 'contentContainerStyle' | 'ListEmptyComponent'
>) {
    const hideTooltips = useHidePluginTooltips()

    return (
        <FlashList
            maintainVisibleContentPosition={MaintainVisibleContentPosition}
            style={gutterCompensation}
            nestedScrollEnabled
            onContentSizeChange={onContentSizeChange}
            contentContainerStyle={contentContainerStyle}
            ListEmptyComponent={ListEmptyComponent}
            data={plugins}
            onScrollBeginDrag={hideTooltips}
            fadingEdgeLength={plugins.length === 1 ? 0 : 16}
            keyExtractor={plugin => plugin.id}
            renderItem={({ item: plugin }) => (
                <PluginCard info={plugin} {...extrasOf?.(plugin)} />
            )}
        />
    )
}

export function InstalledPluginSectionList({
    ListHeaderComponent,
    plugins,
    grouped,
    isEnabled,
    version,
}: {
    ListHeaderComponent?: React.ComponentType | null
    plugins: (readonly [AnyPlugin, InternalPluginMeta])[]
    grouped: boolean
    isEnabled: (plugin: AnyPlugin) => boolean
    version: number
}) {
    const numColumns = useNumColumns()
    const hideTooltips = useHidePluginTooltips()
    const { bottom } = ReactNativeSafeAreaContext.useSafeAreaInsets()

    // biome-ignore lint/correctness/useExhaustiveDependencies: version changes when plugin states do, which isEnabled reads
    const rows = useMemo(
        () =>
            buildPluginRows(
                plugins,
                ([plugin]) => isEnabled(plugin),
                ([plugin]) => plugin.manifest.id,
                grouped,
            ),
        [plugins, grouped, isEnabled, version],
    )

    return (
        <FlashList
            maintainVisibleContentPosition={MaintainVisibleContentPosition}
            style={gutterCompensation}
            contentContainerStyle={{ paddingBottom: 56 + 2 * 16 + bottom }}
            data={rows}
            extraData={version}
            onScrollBeginDrag={hideTooltips}
            fadingEdgeLength={16}
            keyExtractor={row => row.key}
            getItemType={row => row.type}
            overrideItemLayout={(layout, row, _, maxColumns) => {
                if (row.type === 'header') layout.span = maxColumns
            }}
            numColumns={numColumns}
            ListHeaderComponent={ListHeaderComponent}
            ListEmptyComponent={NoPlugins}
            renderItem={({ item: row }) =>
                row.type === 'header' ? (
                    <SectionTitle title={row.title} />
                ) : (
                    <InstalledPluginCard
                        plugin={row.item[0]}
                        meta={row.item[1]}
                    />
                )
            }
        />
    )
}

function SectionTitle({ title }: { title: string }) {
    return (
        <View
            style={{
                paddingHorizontal: PLUGIN_CARD_HALF_GUTTER + 4,
                paddingTop: 16,
                paddingBottom: 4,
            }}
        >
            <Text variant="text-sm/bold" color="text-muted">
                {title.toUpperCase()}
            </Text>
        </View>
    )
}

function NoPlugins() {
    return (
        <Text variant="heading-md/medium" style={{ textAlign: 'center' }}>
            Nenhum plugin encontrado. Tente mudar a pesquisa ou os filtros.
        </Text>
    )
}

function useNumColumns() {
    const { width } = useWindowDimensions()
    const actualWidth = width - styles.pagePadding.paddingHorizontal * 2
    return Math.floor(actualWidth / 448) || 1
}

export interface BrowseEntry {
    key: string
    listing: RepoPluginListing
    repoUrl: string
    repoName: string | null
    version: string
    channel: string
    size: number
    installed?: readonly [AnyPlugin, InternalPluginMeta]
    fresh?: boolean
}

export function BrowsePluginMasonryFlashList({
    entries,
    onInstall,
    empty = NoBrowsePluginsText,
}: {
    entries: BrowseEntry[]
    onInstall: (id: string, repo: string, ref: PluginRef) => Promise<unknown>
    empty?: string
}) {
    const numColumns = useNumColumns()
    const hideTooltips = useHidePluginTooltips()
    const { bottom } = ReactNativeSafeAreaContext.useSafeAreaInsets()

    return (
        <FlashList
            maintainVisibleContentPosition={MaintainVisibleContentPosition}
            masonry
            style={gutterCompensation}
            contentContainerStyle={{ paddingBottom: 16 + bottom, flexGrow: 1 }}
            data={entries}
            onScrollBeginDrag={hideTooltips}
            fadingEdgeLength={16}
            keyExtractor={entry => entry.key}
            numColumns={numColumns}
            ListEmptyComponent={<NoBrowsePlugins text={empty} />}
            renderItem={({ item: entry }) => {
                if (entry.installed) {
                    const [plugin, meta] = entry.installed
                    return <InstalledPluginCard plugin={plugin} meta={meta} />
                }

                return <BrowsePluginCard entry={entry} onInstall={onInstall} />
            }}
        />
    )
}

const NoBrowsePluginsText =
    'Nenhum plugin disponível.\nParece que você chegou ao fim da lista!'

function NoBrowsePlugins({ text }: { text: string }) {
    return (
        <Stack style={styles.flex} align="center" justify="center">
            <Text variant="heading-md/medium" style={{ textAlign: 'center' }}>
                {text}
            </Text>
        </Stack>
    )
}
