import { Design } from '@kaoscord/discord/design'
import { useState } from 'react'
import { View } from 'react-native'
import { useAlertBodyHeight } from '../utils/dialogs'
import { pluralize } from '../utils/strings'
import { PLUGIN_CARD_ESTIMATED_SIZE } from './PluginCard'
import { PluginFlashList, pluginCardDataOf } from './PluginList'
import type { AnyPlugin } from '@kaoscord/plugins/_'

const { AlertModal, AlertActionButton, Text } = Design

export default function PluginHasDependenciesAlert({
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

    return (
        <AlertModal
            title="O plugin precisa de outros plugins"
            content={
                <Text color="text-default">
                    O plugin{' '}
                    <Text variant="text-md/semibold" color="text-default">
                        {plugin.manifest.name}
                    </Text>{' '}
                    depende de{' '}
                    {pluralize(
                        dependencies.length,
                        'outro plugin',
                        'outros plugins',
                    )}{' '}
                    para funcionar. Se continuar, estes plugins também serão
                    ativados:
                </Text>
            }
            extraContent={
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
            }
            actions={
                <>
                    <AlertActionButton
                        onPress={action}
                        text="Ativar todos"
                        variant="primary"
                    />
                    <AlertActionButton text="Cancelar" variant="secondary" />
                    {actionsEnd}
                </>
            }
        />
    )
}
