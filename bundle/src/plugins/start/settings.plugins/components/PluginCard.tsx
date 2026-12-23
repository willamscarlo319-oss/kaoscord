import { getAssetIdByName } from '@kaoscord/assets'
import { styles } from '@kaoscord/components/_'
import FormSwitch from '@kaoscord/components/FormSwitch'
import { Tokens } from '@kaoscord/discord/common/tokens'
import { Design } from '@kaoscord/discord/design'
import {
    getInternalPluginMeta,
    isPluginErrored,
    isPluginEssential,
    isPluginFailed,
    isPluginPendingReload,
    isPluginPendingUpdate,
    isPluginStarted,
    isPluginStopped,
} from '@kaoscord/plugins/_'
import {
    usePluginEnabledInActiveSlot,
    usePluginFlags,
    usePluginSource,
    usePluginStatus,
} from '@kaoscord/plugins/_/react'
import { formatVersion, parsePluginContributor } from '@kaoscord/plugins/utils'
import { memo, useCallback, useMemo, useState } from 'react'
import { Image, Pressable, View } from 'react-native'
import { handleDisablePlugin, handleEnablePlugin } from '../utils/actions'
import { openPluginSettings, showErrorToast } from '../utils/alerts'
import { usePluginToggleBusy } from '../utils/busy'
import { hasSettings } from '../utils/knownSettings'
import { useLocalized } from '../utils/preferences'
import {
    showBrowsePluginActionSheet,
    showPluginContributorsActionSheet,
    showPluginOptionsActionSheet,
} from '../utils/sheets'
import { messageOf, pluralize } from '../utils/strings'
import Pill from './Pill'
import { PluginIcon } from './PluginIcon'
import { PluginTooltip, usePluginTooltip } from './TooltipProvider'
import type { AnyPlugin, InternalPluginMeta } from '@kaoscord/plugins/_'
import type { ReactNode } from 'react'
import type { Localizable } from '../utils/language'
import type { PluginRef } from '../utils/repos'
import type { BrowseEntry } from './PluginList'

const { Card, Text, Stack, Button, createStyles } = Design

const SettingsIcon = getAssetIdByName('SettingsIcon', 'png')!
const DownloadIcon = getAssetIdByName('DownloadIcon', 'png')!

export const PLUGIN_CARD_ESTIMATED_SIZE = 168

export const PLUGIN_CARD_HALF_GUTTER = 6

export interface PluginInfoData {
    name: string
    description: string
    i18n?: Localizable['i18n']
    icon?: string | null
    version?: string
    size?: string
    repository?: string
    onPressVersion?: () => void
    onPressRepository?: () => void
}

export interface PluginInfoProps {
    info: PluginInfoData
    author?: ReactNode
    extraInfo?: ReactNode
    actions?: ReactNode
    footer?: ReactNode
    tags?: ReactNode
    buttons?: ReactNode
    compact?: boolean
}

export interface PluginCardProps extends Omit<PluginInfoProps, 'compact'> {
    onPress?: () => void
    accessibilityHint?: string
}

const CardRipple = { borderless: false }

export const PluginCard = memo(function PluginCard({
    onPress,
    accessibilityHint,
    ...props
}: PluginCardProps) {
    const styles_ = usePluginCardStyles()
    const info = <PluginInfo {...props} compact />

    return (
        <Card style={[styles_.card, styles.grow]}>
            {onPress ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={props.info.name}
                    accessibilityHint={accessibilityHint}
                    android_ripple={CardRipple}
                    style={[styles_.cardContent, styles.grow]}
                    onPress={onPress}
                >
                    {info}
                </Pressable>
            ) : (
                <View style={[styles_.cardContent, styles.grow]}>{info}</View>
            )}
        </Card>
    )
})

export type PluginTagTone =
    | 'positive'
    | 'critical'
    | 'brand'
    | 'warning'
    | 'muted'

export interface PluginTagData {
    key: string
    label: string
    tone: PluginTagTone
}

export const PluginTags = memo(function PluginTags({
    tags,
}: {
    tags: PluginTagData[]
}) {
    const styles_ = usePluginCardStyles()
    if (!tags.length) return null

    return (
        <View style={styles_.tagRow}>
            {tags.map(tag => (
                <View
                    key={tag.key}
                    style={[styles_.tag, styles_[`${tag.tone}Border`]]}
                >
                    <Text
                        variant="text-xs/semibold"
                        style={styles_[`${tag.tone}Text`]}
                    >
                        {tag.label}
                    </Text>
                </View>
            ))}
        </View>
    )
})

export function installedPluginTags(plugin: AnyPlugin, enabled: boolean) {
    const meta = getInternalPluginMeta(plugin)
    const errored = isPluginErrored(plugin) || isPluginFailed(plugin)
    const pendingUpdate = isPluginPendingUpdate(plugin)
    const tags: PluginTagData[] = []

    if (errored)
        tags.push({ key: 'error', label: 'Com erro', tone: 'critical' })
    else if (!enabled)
        tags.push({ key: 'off', label: 'Desativado', tone: 'muted' })
    else if (isPluginStarted(plugin))
        tags.push({ key: 'on', label: 'Ativo', tone: 'positive' })
    else if (isPluginStopped(plugin))
        tags.push({ key: 'stopped', label: 'Parado', tone: 'warning' })

    if (pendingUpdate)
        tags.push({ key: 'update', label: 'Atualização', tone: 'brand' })
    else if (isPluginPendingReload(plugin))
        tags.push({ key: 'reload', label: 'Recarregar', tone: 'warning' })

    if (meta.source?.held === true)
        tags.push({
            key: 'held',
            label: 'Atualizações pausadas',
            tone: 'muted',
        })

    return tags
}

const GlobeEarthIcon = getAssetIdByName('GlobeEarthIcon', 'png')!

const AuthorRipple = { borderless: false }

const PluginAuthorContributorNamesBreakLengthThreshold = 24
const PluginAuthorMaxContributorNamesLength = 36

export const PluginAuthor = memo(function PluginAuthor({
    pluginName,
    author,
    contributors: rawContributors = [],
    small,
}: {
    pluginName: string
    author: string
    contributors?: string[]
    small?: boolean
}) {
    const variant = small ? 'text-sm/medium' : 'heading-md/medium'
    const styles_ = usePluginCardStyles()
    const parsed = parsePluginContributor(author)

    if (
        !parsed ||
        !(parsed.ids.length || parsed.links.length || rawContributors.length)
    )
        return (
            <Text color="text-subtle" style={styles_.author} variant={variant}>
                {parsed?.name ?? author}
            </Text>
        )

    const count = rawContributors.length
    const contributors = rawContributors
        .map(c => parsePluginContributor(c))
        .filter(x => !!x)

    let contributorNames = ''
    let namesShown = 0

    while (namesShown < contributors.length) {
        const newNames =
            namesShown === 0
                ? contributors[namesShown].name
                : `${contributorNames}, ${contributors[namesShown].name}`
        if (
            newNames.length <= PluginAuthorContributorNamesBreakLengthThreshold
        ) {
            contributorNames = newNames
            namesShown++
        } else {
            if (
                namesShown === contributors.length - 1 &&
                newNames.length <= PluginAuthorMaxContributorNamesLength
            ) {
                contributorNames = newNames
                namesShown++
            }

            break
        }
    }

    const contributorsLeft = contributors.length - namesShown

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityHint="Mostra os contatos do autor e dos colaboradores"
            android_ripple={AuthorRipple}
            style={styles_.author}
            onPress={() =>
                showPluginContributorsActionSheet({
                    pluginName,
                    author,
                    contributors: rawContributors,
                })
            }
        >
            <Text variant={variant} style={styles_.authorClickableText}>
                {parsed.name}
                {count
                    ? contributorNames
                        ? `, ${contributorNames}` +
                          (contributorsLeft
                              ? `, ${pluralize(contributorsLeft, 'colaborador', 'colaboradores')}`
                              : '')
                        : `, ${pluralize(count, 'colaborador', 'colaboradores')}`
                    : ''}
            </Text>
        </Pressable>
    )
})

export const PluginInfo = memo(function PluginInfo({
    info: {
        name: rawName,
        description: rawDescription,
        i18n,
        icon,
        version,
        size,
        repository,
        onPressVersion,
        onPressRepository,
    },
    author,
    extraInfo,
    actions,
    footer,
    tags,
    buttons,
    compact,
}: PluginInfoProps) {
    const styles_ = usePluginCardStyles()
    const { name, description } = useLocalized({
        name: rawName,
        description: rawDescription,
        i18n,
    })
    const versionText = version && !size ? `v${version}` : undefined

    return (
        <Stack spacing={10}>
            <Stack
                direction="horizontal"
                spacing={12}
                style={[styles.grow, styles_.topContainer]}
            >
                <View style={styles_.iconTile}>
                    <PluginIcon icon={icon ?? undefined} size={24} />
                </View>
                <Stack spacing={2} style={styles.flex}>
                    <Text
                        variant="heading-md/bold"
                        color="text-strong"
                        lineClamp={2}
                    >
                        {name}
                    </Text>
                    {author ? (
                        <Stack
                            direction="horizontal"
                            spacing={0}
                            align="baseline"
                            style={styles_.byline}
                        >
                            <Text color="text-subtle" variant="text-sm/medium">
                                por{' '}
                            </Text>
                            {author}
                            {versionText ? (
                                <Text
                                    color="text-subtle"
                                    variant="text-sm/medium"
                                >
                                    {` \u2022 ${versionText}`}
                                </Text>
                            ) : null}
                        </Stack>
                    ) : (
                        versionText && (
                            <Text color="text-subtle" variant="text-sm/medium">
                                {versionText}
                            </Text>
                        )
                    )}
                </Stack>
                {extraInfo}
                {size &&
                    (onPressVersion ? (
                        <Pill
                            label={version ? `${version} \u2022 ${size}` : size}
                            accessibilityLabel={`Mudar a versão de ${name}`}
                            onPress={onPressVersion}
                        />
                    ) : (
                        <Text color="text-subtle" variant="text-sm/medium">
                            {version ? `${version} \u2022 ${size}` : size}
                        </Text>
                    ))}
                {actions}
            </Stack>
            {repository &&
                (onPressRepository ? (
                    <View style={styles_.pillRow}>
                        <Pill
                            label={repository}
                            icon={GlobeEarthIcon}
                            accessibilityLabel={`Mudar o repositório de ${name}`}
                            onPress={onPressRepository}
                        />
                    </View>
                ) : (
                    <Stack direction="horizontal" spacing={4} align="center">
                        <Image
                            source={GlobeEarthIcon}
                            style={styles_.repositoryIcon}
                        />
                        <Text
                            color="text-subtle"
                            variant="text-sm/medium"
                            lineClamp={1}
                        >
                            {repository}
                        </Text>
                    </Stack>
                ))}
            {Boolean(description) && (
                <Text
                    style={styles.grow}
                    variant="text-md/medium"
                    color="text-default"
                    lineClamp={compact ? 4 : undefined}
                >
                    {description}
                </Text>
            )}
            {tags}
            {footer}
            {buttons ? <View style={styles_.buttonRow}>{buttons}</View> : null}
        </Stack>
    )
})

export const InstalledPluginCard = memo(function InstalledPluginCard({
    plugin,
    meta,
}: {
    plugin: AnyPlugin
    meta: InternalPluginMeta
}) {
    const savedEnabled = usePluginEnabledInActiveSlot(plugin)
    const { manifest } = plugin
    const { name, description, icon, i18n, author, contributors } = manifest
    const version = formatVersion(manifest.version)

    const info = useMemo(
        () => ({ name, description, icon, i18n, version }),
        [name, description, icon, i18n, version],
    )

    usePluginFlags(plugin)
    usePluginStatus(plugin)
    usePluginSource(plugin)

    const essential = isPluginEssential(meta)
    const started = isPluginStarted(plugin)
    const pendingUpdate = isPluginPendingUpdate(plugin)

    const toggleDisabled = essential || pendingUpdate

    const [settingsRef, showStartTooltip] = usePluginTooltip(
        PluginTooltip.Start,
    )

    const [switchRef, showToggleTooltip] = usePluginTooltip(
        essential ? PluginTooltip.Essential : PluginTooltip.PendingUpdate,
    )

    return (
        <PluginCard
            info={info}
            author={
                <PluginAuthor
                    pluginName={name}
                    author={author}
                    contributors={contributors}
                    small
                />
            }
            tags={
                <PluginTags tags={installedPluginTags(plugin, savedEnabled)} />
            }
            accessibilityHint="Abre as opções do plugin"
            onPress={() => {
                showPluginOptionsActionSheet(plugin)
            }}
            actions={
                <Pressable
                    onPress={() => {
                        if (toggleDisabled) showToggleTooltip()
                    }}
                    ref={switchRef}
                >
                    <InstalledPluginSwitch
                        plugin={plugin}
                        enabled={savedEnabled}
                        toggleDisabled={toggleDisabled}
                    />
                </Pressable>
            }
            buttons={
                hasSettings(plugin) ? (
                    <Pressable
                        ref={settingsRef}
                        onPress={() => {
                            if (!started) showStartTooltip()
                        }}
                    >
                        <Button
                            key={started ? 'started' : 'stopped'}
                            size="sm"
                            variant="secondary"
                            text="Configurar"
                            icon={SettingsIcon}
                            disabled={!started}
                            onPress={() => {
                                openPluginSettings(plugin)
                            }}
                        />
                    </Pressable>
                ) : undefined
            }
        />
    )
})

export const InstalledPluginSwitch = memo(function InstalledPluginSwitch({
    plugin,
    enabled,
    toggleDisabled,
}: {
    plugin: AnyPlugin
    enabled: boolean
    toggleDisabled: boolean
}) {
    const busy = usePluginToggleBusy(plugin.manifest.id)
    return (
        <FormSwitch
            key={plugin.manifest.id}
            disabled={toggleDisabled || busy}
            onValueChange={enabled => {
                ;(enabled
                    ? handleEnablePlugin(plugin)
                    : handleDisablePlugin(plugin)
                ).catch(e => showErrorToast(messageOf(e), 'TOGGLE_ERROR'))
            }}
            value={enabled}
        />
    )
})

export const BrowsePluginCard = memo(function BrowsePluginCard({
    entry,
    onInstall,
}: {
    entry: BrowseEntry
    onInstall: (id: string, repo: string, ref: PluginRef) => Promise<unknown>
}) {
    const [installing, setInstalling] = useState(false)
    const { listing } = entry

    const info = useMemo(
        () => ({ ...listing, version: entry.version || undefined }),
        [listing, entry.version],
    )

    const install = useCallback(
        (repo: string, ref: PluginRef) => {
            setInstalling(true)
            onInstall(listing.id, repo, ref).finally(() => setInstalling(false))
        },
        [onInstall, listing.id],
    )

    const showSheet = () => {
        showBrowsePluginActionSheet({ entry, onInstall: install })
    }

    return (
        <PluginCard
            info={info}
            author={
                <PluginAuthor
                    pluginName={listing.name}
                    author={listing.author}
                    contributors={listing.contributors}
                    small
                />
            }
            tags={entry.fresh ? <PluginTags tags={[NewTag]} /> : undefined}
            accessibilityHint="Abre as opções de instalação"
            onPress={showSheet}
            buttons={
                <Button
                    size="sm"
                    text={installing ? 'Instalando...' : 'Instalar'}
                    icon={DownloadIcon}
                    loading={installing}
                    disabled={installing}
                    accessibilityHint="Pressione e segure para ver as opções de instalação"
                    onPress={() =>
                        install(entry.repoUrl, {
                            type: 'channel',
                            channel: entry.channel,
                            compatible: true,
                        })
                    }
                    onLongPress={showSheet}
                />
            }
        />
    )
})

const NewTag: PluginTagData = { key: 'new', label: 'Novo', tone: 'brand' }

const usePluginCardStyles = createStyles({
    card: {
        padding: 0,
        margin: PLUGIN_CARD_HALF_GUTTER,
        overflow: 'hidden',
    },
    cardContent: {
        padding: 14,
    },
    topContainer: {
        alignItems: 'center',
    },
    iconTile: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
    },
    byline: {
        flexWrap: 'wrap',
    },
    author: {
        flexShrink: 1,
    },
    authorClickableText: {
        color: Tokens.default.colors.TEXT_BRAND,
        fontWeight: 'bold',
    },
    repositoryIcon: {
        tintColor: Tokens.default.colors.TEXT_MUTED,
        width: 14,
        height: 14,
    },
    pillRow: {
        flexDirection: 'row',
    },
    tagRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    tag: {
        borderRadius: 999,
        borderWidth: 1,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    buttonRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    positiveBorder: {
        borderColor: Tokens.default.colors.TEXT_FEEDBACK_POSITIVE,
    },
    positiveText: { color: Tokens.default.colors.TEXT_FEEDBACK_POSITIVE },
    criticalBorder: {
        borderColor: Tokens.default.colors.TEXT_FEEDBACK_CRITICAL,
    },
    criticalText: { color: Tokens.default.colors.TEXT_FEEDBACK_CRITICAL },
    brandBorder: { borderColor: Tokens.default.colors.TEXT_BRAND },
    brandText: { color: Tokens.default.colors.TEXT_BRAND },
    warningBorder: { borderColor: Tokens.default.colors.TEXT_FEEDBACK_WARNING },
    warningText: { color: Tokens.default.colors.TEXT_FEEDBACK_WARNING },
    mutedBorder: { borderColor: Tokens.default.colors.TEXT_MUTED },
    mutedText: { color: Tokens.default.colors.TEXT_MUTED },
})
