import { getAssetIdByName } from '@kaoscord/assets'
import { TableRowAssetIcon } from '@kaoscord/components'
import {
    ActionSheetActionCreators,
    ToastActionCreators,
} from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { Clipboard } from '@kaoscord/externals/react-native-clipboard'
import {
    formatPluginSystemErrorPayload,
    getInternalPluginMeta,
    getPluginDependencies,
    getPluginDependents,
    getUnsatisfiedPluginDependencies,
    hasPluginStub,
    InternalPluginFlags,
    isDefaultsOnlyBoot,
    isPluginEssential,
    isPluginInternal,
    isPluginPendingUpdate,
    isPluginStartable,
    isPluginStarted,
    PluginFlags,
    PluginStatus,
    pList,
    runPluginLate,
    setUpdatesPaused,
    stopPlugin,
} from '@kaoscord/plugins/_'
import {
    usePluginEnabled,
    usePluginEnabledInActiveSlot,
    usePluginFlags,
    usePluginSource,
    usePluginStatus,
} from '@kaoscord/plugins/_/react'
import { formatVersion } from '@kaoscord/plugins/utils'
import { lookupGeneratedIconComponent } from '@kaoscord/utils/discord'
import { Pressable } from 'react-native'
import { ClickOutsideProvider } from 'react-native-click-outside'
import {
    openPluginSettings,
    showErrorToast,
    showPluginClearDataConfirmation,
    showPluginUninstallConfirmation,
} from '../utils/alerts'
import { pluginToggles, usePluginToggleBusy } from '../utils/busy'
import { hasSettings } from '../utils/knownSettings'
import {
    installPluginRef,
    pluginRefOf,
    retargetPluginRef,
} from '../utils/repos'
import {
    messageOf,
    pluralize,
    useRepositoryText,
    versionTextOf,
} from '../utils/strings'
import {
    InstalledPluginSwitch,
    installedPluginTags,
    PluginAuthor,
    PluginInfo,
    PluginTags,
} from './PluginCard'
import { openPluginRefPickerActionSheet } from './PluginRefPickerActionSheet'
import { openPluginRepositoryPickerActionSheet } from './PluginRepositoryPickerActionSheet'
import { RefPickerRow, RepositoryPickerRow } from './PluginSourceRows'
import PluginTooltipsProvider, {
    PluginTooltip,
    usePluginTooltip,
} from './TooltipProvider'
import type { AnyPlugin, InternalPluginMeta } from '@kaoscord/plugins/_'

export interface PluginOptionsActionSheetProps {
    plugin: AnyPlugin
    sheetKey: string
}

const {
    ActionSheet,
    IconButton,
    TableRowGroup,
    TableRow,
    TableSwitchRow,
    Text,
    Stack,
} = Design

const FileWarningIcon = getAssetIdByName('FileWarningIcon', 'png')!
const PlayIcon = getAssetIdByName('PlayIcon', 'png')!
const SettingsIcon = getAssetIdByName('SettingsIcon', 'png')!
const HandRequestSpeakIcon = getAssetIdByName('HandRequestSpeakIcon', 'png')!
const TrashIcon = getAssetIdByName('TrashIcon', 'png')!
const RetryIcon = getAssetIdByName('RetryIcon', 'png')!

export default function PluginOptionsActionSheet({
    plugin,
    sheetKey,
}: PluginOptionsActionSheetProps) {
    return (
        <ActionSheet>
            <ClickOutsideProvider>
                <PluginTooltipsProvider>
                    <PluginOptions plugin={plugin} sheetKey={sheetKey} />
                </PluginTooltipsProvider>
            </ClickOutsideProvider>
        </ActionSheet>
    )
}

function PluginOptions({ plugin, sheetKey }: PluginOptionsActionSheetProps) {
    const savedEnabled = usePluginEnabledInActiveSlot(plugin)
    const meta = getInternalPluginMeta(plugin)
    const essential = isPluginEssential(meta)
    const pendingUpdate = isPluginPendingUpdate(plugin)
    const { name, author, contributors, description, icon, version } =
        plugin.manifest

    const [switchRef, showPendingUpdateTooltip] = usePluginTooltip(
        PluginTooltip.PendingUpdate,
    )

    return (
        <Stack spacing={24} style={{ paddingTop: 8 }}>
            <PluginInfo
                info={{
                    name,
                    description,
                    icon,
                    i18n: plugin.manifest.i18n,
                    version: formatVersion(version),
                }}
                author={
                    <PluginAuthor
                        pluginName={name}
                        author={author}
                        contributors={contributors}
                    />
                }
                tags={
                    <PluginTags
                        tags={installedPluginTags(plugin, savedEnabled)}
                    />
                }
                actions={
                    !essential && (
                        <Pressable
                            onPress={() => {
                                if (pendingUpdate) showPendingUpdateTooltip()
                            }}
                            ref={switchRef}
                        >
                            <InstalledPluginSwitch
                                plugin={plugin}
                                enabled={savedEnabled}
                                toggleDisabled={pendingUpdate}
                            />
                        </Pressable>
                    )
                }
            />
            <PluginActions
                plugin={plugin}
                closeSheet={() => {
                    ActionSheetActionCreators.hideActionSheet(sheetKey)
                }}
            />
            <ErrorsSection plugin={plugin} meta={meta} />
            <UpdatesSection plugin={plugin} meta={meta} />
            <AdvancedSection plugin={plugin} meta={meta} />
        </Stack>
    )
}

function ErrorsSection({
    plugin,
    meta,
}: {
    plugin: AnyPlugin
    meta: InternalPluginMeta
}) {
    const errors = [...plugin.errors, ...meta.nativeErrors]

    return (
        errors.length > 0 && (
            <TableRowGroup hasIcons>
                <TableRow
                    variant="danger"
                    label="Erros"
                    icon={
                        <TableRowAssetIcon
                            variant="danger"
                            name="CircleErrorIcon"
                        />
                    }
                    subLabel={`${pluralize(errors.length, 'erro', 'erros')}. Toque para copiar.`}
                    onPress={() => {
                        Clipboard.setString(
                            errors
                                .map(formatPluginSystemErrorPayload)
                                .join('\n\n'),
                        )
                        showCopiedToClipboardToast()
                    }}
                />
            </TableRowGroup>
        )
    )
}

function AdvancedSection({
    plugin,
    meta,
}: {
    plugin: AnyPlugin
    meta: InternalPluginMeta
}) {
    const flags = usePluginFlags(plugin)
    const status = usePluginStatus(plugin)
    const dependents = getPluginDependents(plugin, true)
    const dependencies = getPluginDependencies(plugin, false)
    const { id, name } = plugin.manifest

    return (
        <TableRowGroup hasIcons title="Avançado">
            <IdRow id={id} />
            <TableRow
                icon={<TableRowAssetIcon name="CircleInformationIcon" />}
                label="Status"
                subLabel={bitFieldToString(PluginStatus, status)}
            />
            <TableRow
                icon={<TableRowAssetIcon name="FlagIcon" />}
                label="Sinalizadores"
                subLabel={bitFieldToString(PluginFlags, flags)}
            />
            {meta.iflags > 0 && (
                <TableRow
                    icon={<TableRowAssetIcon name="FlagIcon" />}
                    label="Sinalizadores internos"
                    subLabel={bitFieldToString(
                        InternalPluginFlags,
                        meta.iflags,
                    )}
                />
            )}
            {dependencies.length > 0 && (
                <TableRow
                    icon={<TableRowAssetIcon name="ListBulletsIcon" />}
                    label="Dependências"
                    subLabel={`${name} depende de ${pluralize(dependencies.length, 'outro plugin', 'outros plugins')}`}
                    onPress={() => {
                        ActionSheetActionCreators.openLazy(
                            import('./PluginRelationsListActionSheet'),
                            `plugin-deps-${id}`,
                            {
                                title: `Dependências de ${name}`,
                                unsatisfiedTitle: `Dependências não atendidas de ${name}`,
                                unsatisfiedPlugins:
                                    getUnsatisfiedPluginDependencies(
                                        plugin,
                                    ).map(id => pList.get(id) ?? id),
                                plugins: dependencies,
                                dependencyMap: plugin.manifest.dependencies!,
                            },
                            'stack',
                        )
                    }}
                />
            )}
            {dependents.length > 0 && (
                <TableRow
                    icon={<TableRowAssetIcon name="ListBulletsIcon" />}
                    label="Dependentes"
                    subLabel={`${pluralize(dependents.length, 'outro plugin depende', 'outros plugins dependem')} de ${name}`}
                    onPress={() => {
                        ActionSheetActionCreators.openLazy(
                            import('./PluginRelationsListActionSheet'),
                            `plugin-dependents-${id}`,
                            {
                                title: `Dependentes de ${name}`,
                                plugins: dependents,
                            },
                            'stack',
                        )
                    }}
                />
            )}
        </TableRowGroup>
    )
}

function UpdatesSection({
    plugin,
    meta,
}: {
    plugin: AnyPlugin
    meta: InternalPluginMeta
}) {
    const source = usePluginSource(plugin)
    const builtIn = isPluginInternal(meta) && !source
    const repo = source?.repo ?? null
    const { id, name } = plugin.manifest

    usePluginFlags(plugin)

    return (
        <TableRowGroup title="Atualizações">
            {!isPluginInternal(meta) && (
                <AllowUpdatesRow plugin={plugin} held={source?.held ?? false} />
            )}
            <RepositoryPickerRow
                text={useRepositoryText(repo, builtIn)}
                onPress={
                    builtIn
                        ? undefined
                        : () =>
                              openPluginRepositoryPickerActionSheet({
                                  id,
                                  name,
                                  repo,
                                  onSelect: offer =>
                                      installPluginRef(
                                          id,
                                          offer.url,
                                          retargetPluginRef(
                                              pluginRefOf(plugin),
                                              offer.listing,
                                          ),
                                      ),
                              })
                }
            />
            <RefPickerRow
                pluginRef={repo ? pluginRefOf(plugin) : undefined}
                version={versionTextOf(plugin)}
                onPress={
                    repo
                        ? () =>
                              openPluginRefPickerActionSheet({
                                  id,
                                  repo,
                                  pluginRef: pluginRefOf(plugin),
                                  onSelect: ref =>
                                      installPluginRef(id, repo, ref),
                              })
                        : undefined
                }
            />
        </TableRowGroup>
    )
}

function AllowUpdatesRow({
    plugin,
    held,
}: {
    plugin: AnyPlugin
    held: boolean
}) {
    const allowUpdates = !held

    return (
        <TableSwitchRow
            icon={
                <TableRowAssetIcon
                    IconComponent={lookupGeneratedIconComponent('RefreshIcon')!}
                />
            }
            label="Permitir atualizações"
            subLabel={
                allowUpdates ? undefined : (
                    <Text
                        color="text-feedback-critical"
                        variant="text-xs/medium"
                    >
                        Outros plugins não poderão ser atualizados se precisarem
                        de uma versão mais nova de {plugin.manifest.name}
                    </Text>
                )
            }
            value={allowUpdates}
            onValueChange={value => {
                setUpdatesPaused(plugin, !value).catch(e =>
                    showErrorToast(messageOf(e), 'PAUSE_UPDATES_ERROR'),
                )
            }}
        />
    )
}

function bitFieldToString(map: Record<string, number>, bitField: number) {
    return (
        Object.entries(map)
            .filter(([, value]) => bitField & value)
            .map(([key]) => key)
            .join(', ') || '-'
    )
}

export function IdRow({ id }: { id: string }) {
    return (
        <TableRow
            icon={<TableRowAssetIcon name="IdIcon" />}
            label="ID"
            subLabel={id}
            onPress={() => {
                Clipboard.setString(id)
                showCopiedToClipboardToast()
            }}
        />
    )
}

function PluginActions({
    plugin,
    closeSheet,
}: {
    plugin: AnyPlugin
    closeSheet: () => void
}) {
    const [controlRef, showControlBlockedTooltip] = usePluginTooltip(
        PluginTooltip.ControlBlocked,
    )
    const [settingsRef, showStartTooltip] = usePluginTooltip(
        PluginTooltip.Start,
    )

    const meta = getInternalPluginMeta(plugin)
    const startable = isPluginStartable(plugin)
    const started = isPluginStarted(plugin)
    const enabled = usePluginEnabled(plugin)
    const running = Boolean(usePluginStatus(plugin))
    const notActionable = !running && (!startable || isDefaultsOnlyBoot)
    const busy = usePluginToggleBusy(plugin.manifest.id)
    const control = (work: () => Promise<unknown>, code: string) =>
        pluginToggles.run(plugin.manifest.id, async () => {
            try {
                await work()
            } catch (e) {
                showErrorToast(messageOf(e), code)
            }
        })

    return (
        <Stack
            direction="horizontal"
            justify="space-around"
            style={{ paddingHorizontal: 8, paddingVertical: 16 }}
        >
            {hasSettings(plugin) && (
                <Pressable
                    onPress={() => {
                        if (!started) showStartTooltip()
                    }}
                >
                    <IconButton
                        ref={settingsRef}
                        variant="secondary"
                        size="lg"
                        icon={SettingsIcon}
                        label="Configurações"
                        disabled={!started}
                        onPress={() => {
                            openPluginSettings(plugin)
                            closeSheet()
                        }}
                    />
                </Pressable>
            )}
            {enabled && !isPluginEssential(meta) && (
                <Pressable
                    onPress={() => {
                        if (notActionable) showControlBlockedTooltip()
                    }}
                >
                    <IconButton
                        ref={controlRef}
                        variant="secondary"
                        size="lg"
                        icon={running ? HandRequestSpeakIcon : PlayIcon}
                        label={running ? 'Parar' : 'Iniciar'}
                        disabled={notActionable || busy}
                        onPress={() =>
                            control(
                                () =>
                                    running
                                        ? stopPlugin(plugin)
                                        : runPluginLate(plugin),
                                'RUN_STOP_ERROR',
                            )
                        }
                    />
                </Pressable>
            )}
            {running && !isPluginEssential(meta) && (
                <IconButton
                    variant="secondary"
                    size="lg"
                    icon={RetryIcon}
                    label="Reiniciar"
                    disabled={busy || isDefaultsOnlyBoot}
                    onPress={() =>
                        control(async () => {
                            await stopPlugin(plugin)
                            await runPluginLate(plugin)
                        }, 'RESTART_ERROR')
                    }
                />
            )}
            <IconButton
                variant="secondary"
                size="lg"
                icon={FileWarningIcon}
                label="Limpar dados"
                onPress={() => {
                    showPluginClearDataConfirmation(plugin, closeSheet)
                }}
            />
            {!isPluginInternal(meta) && (
                <IconButton
                    variant="destructive"
                    size="lg"
                    icon={TrashIcon}
                    label={
                        hasPluginStub(meta)
                            ? 'Desinstalar atualizações'
                            : 'Desinstalar'
                    }
                    onPress={() => {
                        showPluginUninstallConfirmation(plugin, closeSheet)
                    }}
                />
            )}
        </Stack>
    )
}

const CopyIcon = lookupGeneratedIconComponent('CopyIcon')!

export function showCopiedToClipboardToast() {
    ToastActionCreators.open('KAOSCORD_PLUGIN_SETTINGS_COPIED', {
        text: 'Copiado para a área de transferência',
        icon: CopyIcon,
    })
}
