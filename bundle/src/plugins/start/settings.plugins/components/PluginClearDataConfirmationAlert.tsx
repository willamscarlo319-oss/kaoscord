import { Design } from '@kaoscord/discord/design'
import type { AnyPlugin } from '@kaoscord/plugins/_'

const { AlertModal, AlertActionButton, Text } = Design

export default function PluginClearDataConfirmationAlert({
    plugin,
    action,
}: {
    plugin: AnyPlugin
    action: () => Promise<void>
}) {
    return (
        <AlertModal
            title="Limpar os dados do plugin?"
            content={
                <Text color="text-default">
                    Todos os dados de{' '}
                    <Text variant="text-md/semibold" color="text-default">
                        {plugin.manifest.name}
                    </Text>
                    , incluindo arquivos e configurações, serão excluídos
                </Text>
            }
            actions={
                <>
                    <AlertActionButton
                        onPress={action}
                        text="Limpar"
                        variant="destructive"
                    />
                    <AlertActionButton text="Cancelar" variant="secondary" />
                </>
            }
        />
    )
}
