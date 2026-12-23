import { getAssetByName, getAssetIdByName } from '@kaoscord/assets'
import { styles } from '@kaoscord/components/_'
import Page from '@kaoscord/components/Page'
import SearchInput from '@kaoscord/components/SearchInput'
import { ActionSheetActionCreators } from '@kaoscord/discord/actions'
import { Tokens } from '@kaoscord/discord/common/tokens'
import { Design } from '@kaoscord/discord/design'
import { ReactNativeSafeAreaContext } from '@kaoscord/externals/react-native-safe-area-context'
import { reloadApp } from '@kaoscord/modules/native/app'
import {
    getInternalPluginMeta,
    isDefaultsOnlyBoot,
    isPluginEnabledInActiveSlot,
    isPluginErrored,
    isPluginEssential,
    isPluginFailed,
    isPluginInternal,
    isPluginPendingReload,
    isPluginPendingUpdate,
    PluginFlags,
    pEmitter,
    pList,
} from '@kaoscord/plugins/_'
import { useHasFlagPluginCount } from '@kaoscord/plugins/_/react'
import { debounce } from '@kaoscord/utils/callback'
import { useNavigation, useRoute } from '@react-navigation/native'
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react'
import { Image, ScrollView, View } from 'react-native'
import KaosCordIcon from '~assets/KaosCordIcon'
import {
    belongsOnPage,
    isSupportPlugin,
    matchInfoOfManifest,
    usePluginClaimsVersion,
} from '../claims'
import LanguageToggle from '../components/LanguageToggle'
import { InstalledPluginSectionList } from '../components/PluginList'
import PluginTooltipsProvider from '../components/TooltipProvider'
import { RouteNames, Setting } from '../constants'
import { hasSettings } from '../utils/knownSettings'
import { localize } from '../utils/language'
import { QuickFilters, summarizePlugins } from '../utils/overview'
import { usePluginLanguage } from '../utils/preferences'
import { pluralize } from '../utils/strings'
import type { ReactNavigationParamList } from '@kaoscord/externals/react-navigation'
import type { AnyPlugin, InternalPluginMeta } from '@kaoscord/plugins/_'
import type { NavigationProp, RouteProp } from '@react-navigation/core'
import type { PluginsPageProps } from '../api'
import type { FilterAndSortActionSheetProps } from '../components/FilterAndSortActionSheet'
import type { QuickFilter } from '../utils/overview'

const { Stack, IconButton, FloatingActionButton, LayerScope, Card, Text } =
    Design

const FiltersHorizontalIcon = getAssetIdByName('FiltersHorizontalIcon', 'png')!
const SettingsIcon = getAssetIdByName('SettingsIcon')!
const PlusLargeIcon = getAssetIdByName('PlusLargeIcon')!

export default function KaosCordPluginsSettingScreen() {
    return <PluginsPage />
}

export function PluginsPage(props: Partial<PluginsPageProps>) {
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

const SearchDebounceTime = 100

const Filters: FilterAndSortActionSheetProps['filters'] = {
    Ativados: {
        icon: getAssetIdByName('CircleCheckIcon')!,
        filter: plugin => isPluginEnabledInActiveSlot(plugin),
    },
    Desativados: {
        icon: getAssetIdByName('CircleXIcon')!,
        filter: plugin => !isPluginEnabledInActiveSlot(plugin),
    },
    'Com erros': {
        icon: getAssetIdByName('CircleErrorIcon')!,
        filter: plugin => plugin.errors.length > 0,
    },
    'Recarregamento pendente': {
        icon: getAssetIdByName('RetryIcon')!,
        filter: plugin => isPluginPendingReload(plugin),
    },
    'Atualização pendente': {
        icon: getAssetIdByName('RefreshIcon')!,
        filter: plugin => isPluginPendingUpdate(plugin),
    },
    Configuráveis: {
        icon: getAssetIdByName('SettingsIcon')!,
        desc: 'Podem ser ativados e desativados ou têm configurações ajustáveis.',
        filter: (plugin, meta) =>
            !isPluginEssential(meta) || hasSettings(plugin),
    },
    Internos: {
        icon: KaosCordIcon,
        desc: 'Incluídos no KaosCord.',
        filter: (_, meta) => isPluginInternal(meta),
    },
    Bibliotecas: {
        icon:
            getAssetIdByName('BookCheckIcon') ?? getAssetIdByName('FileIcon')!,
        desc: 'Complementos que outros plugins usam e pacotes de temas. Ficam fora da lista normal.',
        filter: plugin => isSupportPlugin(matchInfoOfManifest(plugin.manifest)),
    },
} satisfies FilterAndSortActionSheetProps['filters']
const DefaultFilters: FilterAndSortActionSheetProps['filter'] = [
    'Configuráveis',
]

const DefaultSort: keyof typeof Sorts = 'Nome'
const Sorts = {
    Nome: [
        getAssetIdByName('IdIcon')!,
        (a, b) => a.manifest.name.localeCompare(b.manifest.name),
    ],
    'Ativados primeiro': [
        getAssetIdByName('CircleCheckIcon')!,
        (a, b) =>
            isPluginEnabledInActiveSlot(a) === isPluginEnabledInActiveSlot(b)
                ? a.manifest.name.localeCompare(b.manifest.name)
                : isPluginEnabledInActiveSlot(a)
                  ? -1
                  : 1,
    ],
} satisfies FilterAndSortActionSheetProps['sorts']

function HeaderButton() {
    const navigation = useNavigation<NavigationProp<any>>()

    return (
        <IconButton
            icon={SettingsIcon}
            onPress={() =>
                navigation.navigate(RouteNames[Setting.KaosCordPluginsAdvanced])
            }
            variant="tertiary"
        />
    )
}

function BrowseFloatingActionButton({
    disabled,
    onBrowse,
}: {
    disabled?: boolean
    onBrowse?: () => void
}) {
    const navigation = useNavigation<NavigationProp<any>>()
    const { bottom } = ReactNativeSafeAreaContext.useSafeAreaInsets()

    return (
        <FloatingActionButton
            disabled={disabled}
            positionBottom={16 + bottom}
            icon={PlusLargeIcon}
            accessibilityLabel="Explorar plugins"
            onPress={
                onBrowse ??
                (() =>
                    navigation.navigate(
                        RouteNames[Setting.KaosCordPluginsBrowse],
                    ))
            }
        />
    )
}

const ShieldIcon = getAssetByName('ShieldIcon')!
const RecoveryBannerTitleVariant = 'text-md/semibold'

const useRecoveryBannerStyles = Design.createStyles({
    icon: {
        tintColor: Tokens.default.colors.TEXT_DEFAULT,
        height: Design.TextStyleSheet[RecoveryBannerTitleVariant].lineHeight,
        width: undefined,
        aspectRatio: (ShieldIcon.width ?? 1) / (ShieldIcon.height ?? 1),
    },
})

function RecoveryModeBanner() {
    const styles = useRecoveryBannerStyles()

    return (
        <Card style={{ marginHorizontal: 6, marginVertical: 6, boxShadow: '' }}>
            <Stack spacing={12}>
                <Stack direction="horizontal" spacing={8} align="center">
                    <Image
                        source={ShieldIcon.id}
                        resizeMode="contain"
                        style={styles.icon}
                    />
                    <Text variant={RecoveryBannerTitleVariant}>
                        Modo de recuperação
                    </Text>
                </Stack>
                <Text variant="text-sm/medium">
                    Você está usando só os plugins padrão. Outros plugins não
                    podem ser iniciados no modo de recuperação.{'\n\n'}
                    Desative ou desinstale os plugins que podem estar causando
                    problemas e recarregue o app para sair do modo de
                    recuperação.
                </Text>
                <Stack spacing={8}>
                    <Design.Button
                        icon={getAssetIdByName('RetryIcon')}
                        size="sm"
                        text="Sair do modo de recuperação"
                        onPress={() => {
                            reloadApp()
                        }}
                    />
                </Stack>
            </Stack>
        </Card>
    )
}

const RetryIcon = getAssetByName('RetryIcon')!

const usePendingReloadBannerStyles = Design.createStyles({
    icon: {
        tintColor: Tokens.default.colors.TEXT_DEFAULT,
        height: Design.TextStyleSheet[RecoveryBannerTitleVariant].lineHeight,
        width: undefined,
        aspectRatio: (RetryIcon.width ?? 1) / (RetryIcon.height ?? 1),
    },
})

function PendingReloadBanner() {
    const styles = usePendingReloadBannerStyles()
    const reloads = useHasFlagPluginCount(PluginFlags.PendingReload)
    const updates = useHasFlagPluginCount(PluginFlags.PendingUpdate)

    if (!reloads && !updates) return null

    const parts: string[] = []
    if (updates)
        parts.push(
            pluralize(
                updates,
                'atualização de plugin',
                'atualizações de plugins',
            ),
        )
    if (reloads)
        parts.push(
            pluralize(reloads, 'alteração de plugin', 'alterações de plugins'),
        )

    return (
        <Card style={{ marginHorizontal: 6, marginVertical: 6, boxShadow: '' }}>
            <Stack spacing={12}>
                <Stack direction="horizontal" spacing={8} align="center">
                    <Image
                        source={RetryIcon.id}
                        resizeMode="contain"
                        style={styles.icon}
                    />
                    <Text variant={RecoveryBannerTitleVariant}>
                        Recarregue para aplicar as alterações
                    </Text>
                </Stack>
                <Text variant="text-sm/medium">
                    {parts.join(' e ')}{' '}
                    {updates + reloads === 1
                        ? 'será aplicada'
                        : 'serão aplicadas'}{' '}
                    ao recarregar.
                </Text>
                <Design.Button
                    icon={RetryIcon.id}
                    size="sm"
                    text="Recarregar agora"
                    onPress={() => {
                        reloadApp()
                    }}
                />
            </Stack>
        </Card>
    )
}

const UpdatesIcon = getAssetIdByName('DownloadIcon')!

const overviewEntryOf = (plugin: AnyPlugin) => ({
    enabled: isPluginEnabledInActiveSlot(plugin),
    failed: isPluginFailed(plugin) || isPluginErrored(plugin),
})

function usePluginStatesVersion() {
    const [version, setVersion] = useState(0)

    useEffect(() => {
        const bump = () => setVersion(v => v + 1)
        const events = [
            'register',
            'unregister',
            'stateUpdate',
            'statusUpdate',
        ] as const

        for (const event of events) pEmitter.on(event, bump)
        return () => {
            for (const event of events) pEmitter.off(event, bump)
        }
    }, [])

    return version
}

function PluginsOverview({
    plugins,
}: {
    plugins: (readonly [AnyPlugin, InternalPluginMeta])[]
}) {
    const navigation = useNavigation<NavigationProp<any>>()
    const { installed, enabled, failed } = summarizePlugins(
        plugins.map(([plugin]) => overviewEntryOf(plugin)),
    )

    return (
        <Card style={{ marginHorizontal: 6, marginVertical: 6, boxShadow: '' }}>
            <Stack spacing={12}>
                <Text variant="text-md/semibold">
                    {[
                        pluralize(installed, 'plugin', 'plugins'),
                        pluralize(enabled, 'ativo', 'ativos'),
                        ...(failed
                            ? [pluralize(failed, 'com erro', 'com erro')]
                            : []),
                    ].join(' · ')}
                </Text>
                <Stack direction="horizontal" spacing={8}>
                    <View style={styles.grow}>
                        <Design.Button
                            icon={RetryIcon.id}
                            size="sm"
                            variant="secondary"
                            text="Reiniciar plugins"
                            onPress={() => {
                                reloadApp()
                            }}
                        />
                    </View>
                    <View style={styles.grow}>
                        <Design.Button
                            icon={UpdatesIcon}
                            size="sm"
                            variant="secondary"
                            text="Atualizações"
                            onPress={() =>
                                navigation.navigate(
                                    RouteNames[Setting.KaosCordPluginsUpdates],
                                )
                            }
                        />
                    </View>
                </Stack>
            </Stack>
        </Card>
    )
}

function QuickFilterChips({
    value,
    onChange,
}: {
    value: QuickFilter
    onChange: (value: QuickFilter) => void
}) {
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, flexShrink: 0 }}
            contentContainerStyle={{ gap: 8, paddingVertical: 6 }}
        >
            {(Object.keys(QuickFilters) as QuickFilter[]).map(key => (
                <Design.Button
                    key={key}
                    size="sm"
                    variant={key === value ? 'primary' : 'secondary'}
                    text={QuickFilters[key].label}
                    onPress={() => onChange(key)}
                />
            ))}
            <View style={quickDividerStyle} />
            <LanguageToggle />
        </ScrollView>
    )
}

const quickDividerStyle = { width: 8 }

function snapshotPlugins() {
    return [...pList.values()].map(
        plugin => [plugin, getInternalPluginMeta(plugin)] as const,
    )
}

function Screen({ match, onBrowse }: Partial<PluginsPageProps>) {
    const navigation = useNavigation()
    const route =
        useRoute<
            RouteProp<
                ReactNavigationParamList,
                (typeof RouteNames)[typeof Setting.KaosCordPlugins]
            >
        >()

    const [search, setSearch] = useState('')
    const language = usePluginLanguage()
    const debouncedSetSearch = useCallback(
        debounce(setSearch, SearchDebounceTime),
        [],
    )

    useLayoutEffect(() => {
        if (!match)
            navigation.setOptions({
                headerRight: () => <HeaderButton />,
            })
    }, [navigation, match])

    const filter = route.params?.filter ?? DefaultFilters
    const matchAll = route.params?.matchAll ?? true
    const reverse = route.params?.reverse ?? false
    const sort = route.params?.sort ?? DefaultSort

    const hasFilter = useMemo(
        () =>
            filter.length !== DefaultFilters.length ||
            filter.every(f => !DefaultFilters.includes(f)) ||
            matchAll !== true ||
            reverse !== false ||
            sort !== DefaultSort,
        [filter, matchAll, reverse, sort],
    )

    const [allPlugins, setAllPlugins] = useState(snapshotPlugins)
    const [quick, setQuick] = useState<QuickFilter>('all')
    const claimsVersion = usePluginClaimsVersion()
    const statesVersion = usePluginStatesVersion()

    useEffect(() => {
        const handleUpdate = () => setAllPlugins(snapshotPlugins())

        pEmitter.on('register', handleUpdate)
        pEmitter.on('unregister', handleUpdate)

        return () => {
            pEmitter.off('register', handleUpdate)
            pEmitter.off('unregister', handleUpdate)
        }
    }, [])

    // biome-ignore lint/correctness/useExhaustiveDependencies: claimsVersion changes when claims do, which belongsOnPage reads
    const pagePlugins = useMemo(
        () =>
            allPlugins.filter(([plugin]) =>
                belongsOnPage(
                    matchInfoOfManifest(plugin.manifest),
                    match,
                    filter.includes('Bibliotecas'),
                    plugin.errors.length > 0 ||
                        isPluginPendingReload(plugin) ||
                        isPluginPendingUpdate(plugin),
                ),
            ),
        [allPlugins, match, claimsVersion, filter],
    )

    const toggleable = useMemo(
        () => pagePlugins.filter(([, meta]) => !isPluginEssential(meta)),
        [pagePlugins],
    )

    // biome-ignore lint/correctness/useExhaustiveDependencies: statesVersion changes when plugin states do, which the quick filter reads
    const plugins = useMemo(
        () =>
            pagePlugins
                .filter(([plugin]) =>
                    QuickFilters[quick].match(overviewEntryOf(plugin)),
                )
                .filter(([plugin, meta]) => {
                    if (filter.length === 0) return true
                    if (matchAll)
                        return filter.every(f =>
                            Filters[f].filter(plugin, meta),
                        )

                    return filter.some(f => Filters[f].filter(plugin, meta))
                })
                .filter(([plugin]) => {
                    const { manifest } = plugin
                    const query = search.toLowerCase()
                    if (!query) return true
                    const shown = localize(manifest, language)
                    return [
                        shown.name,
                        shown.description,
                        manifest.name,
                        manifest.description,
                        manifest.author,
                    ].some(text => text.toLowerCase().includes(query))
                })
                .sort(([a], [b]) => {
                    const result = Sorts[sort as keyof typeof Sorts][1](a, b)
                    return reverse ? -result : result
                }),
        [
            pagePlugins,
            filter,
            matchAll,
            reverse,
            sort,
            search,
            quick,
            statesVersion,
            language,
        ],
    )

    // biome-ignore lint/correctness/useExhaustiveDependencies: statesVersion changes when plugin states do, which the overview reads
    const Header = useCallback(
        () => (
            <>
                {isDefaultsOnlyBoot && <RecoveryModeBanner />}
                <PendingReloadBanner />
                {!match && <PluginsOverview plugins={toggleable} />}
            </>
        ),
        [match, toggleable, statesVersion],
    )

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
                            import('../components/FilterAndSortActionSheet'),
                            'filter-and-sort-plugins',
                            {
                                filters: Filters,
                                filter,
                                setFilter: filter =>
                                    navigation.setParams({ filter }),
                                matchAll,
                                setMatchAll: matchAll =>
                                    navigation.setParams({ matchAll }),
                                reverse,
                                setReverse: reverse =>
                                    navigation.setParams({ reverse }),
                                sorts: Sorts,
                                sort,
                                setSort: sort => navigation.setParams({ sort }),
                            },
                        )
                    }
                />
            </Stack>
            <QuickFilterChips value={quick} onChange={setQuick} />
            <InstalledPluginSectionList
                ListHeaderComponent={Header}
                plugins={plugins}
                grouped={quick === 'all' && sort === DefaultSort && !reverse}
                isEnabled={isPluginEnabledInActiveSlot}
                version={statesVersion}
            />
            <BrowseFloatingActionButton onBrowse={onBrowse} />
        </>
    )
}
