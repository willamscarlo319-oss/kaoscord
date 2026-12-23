import { Design } from '@kaoscord/discord/design'
import {
    getInternalPluginMeta,
    hasPluginStub,
    isPluginPendingReload,
    isPluginPendingUpdate,
} from '@kaoscord/plugins/_'
import { useState } from 'react'
import { View } from 'react-native'
import { useAlertBodyHeight } from '../utils/dialogs'
import { PLUGIN_CARD_ESTIMATED_SIZE } from './PluginCard'
import { PluginFlashList, pluginCardDataOf } from './PluginList'
import type { AnyPlugin } from '@kaoscord/plugins/_'

const { AlertModal, AlertActionButton, Text } = Design

export default function PluginUninstallConfirmationAlert({
    plugin,
    dependencies,
    action,
}: {
    plugin: AnyPlugin
    dependencies: AnyPlugin[]
    action: () => Promise<void>
}) {
    const { available, bodyRef, onLayout, actionsEnd } = useAlertBodyHeight()
    const [height, setHeight] = useState(
        PLUGIN_CARD_ESTIMATED_SIZE * dependencies.length,
    )

    const reloadPending =
        isPluginPendingReload(plugin) || isPluginPendingUpdate(plugin)
    const updates = hasPluginStub(getInternalPluginMeta(plugin))

    return (
        <AlertModal
            title={
                updates
                    ? `Desinstalar as atualizações de ${plugin.manifest.name}?`
                    : `Desinstalar ${plugin.manifest.name}?`
            }
            content={
                <Text color="text-default">
                    {updates ? (
                        <>
                            A versão integrada de{' '}
                            <Text
                                variant="text-md/semibold"
                                color="text-default"
                            >
                                {plugin.manifest.name}
                            </Text>{' '}
                            será restaurada. Todos os dados dele serão
                            removidos. Isso não pode ser desfeito.
                        </>
                    ) : (
                        <>
                            <Text
                                variant="text-md/semibold"
                                color="text-default"
                            >
                                {plugin.manifest.name}
                            </Text>{' '}
                            e todos os dados dele serão removidos. Isso não pode
                            ser desfeito.
                        </>
                    )}
                </Text>
            }
            extraContent={
                <>
                    {reloadPending && (
                        <Text
                            variant="text-md/semibold"
                            color="text-feedback-critical"
                        >
                            Este plugin está esperando recarregar. Desinstalar
                            agora pode causar efeitos colaterais indesejados.
                        </Text>
                    )}
                    {dependencies.length > 0 && (
                        <>
                            <Text
                                variant="text-md/semibold"
                                color="text-feedback-warning"
                            >
                                Estes plugins precisam de {plugin.manifest.name}
                                e serão desativados:
                            </Text>
                            <View
                                ref={bodyRef}
                                onLayout={onLayout}
                                style={{ height: Math.min(height, available) }}
                            >
                                <PluginFlashList
                                    plugins={dependencies.map(pluginCardDataOf)}
                                    onContentSizeChange={(_, h) => setHeight(h)}
                                />
                            </View>
                        </>
                    )}
                </>
            }
            actions={
                <>
                    <AlertActionButton
                        onPress={action}
                        text={
                            updates ? 'Desinstalar atualizações' : 'Desinstalar'
                        }
                        variant="destructive"
                    />
                    <AlertActionButton text="Cancelar" variant="secondary" />
                    {actionsEnd}
                </>
            }
        />
    )
}
