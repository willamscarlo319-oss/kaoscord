import { Design } from '@kaoscord/discord/design'
import { Clipboard } from '@kaoscord/externals/react-native-clipboard'
import { formatPluginSystemErrorPayload } from '@kaoscord/plugins/_'
import type { PluginSystemErrorPayload } from '@kaoscord/plugins/_'

const { AlertModal, AlertActionButton, Text } = Design

export default function PluginInstallFailedAlert({
    error,
}: {
    error: PluginSystemErrorPayload
}) {
    return (
        <AlertModal
            title="Falha ao instalar o plugin"
            content={
                <Text variant="text-md/medium" color="text-feedback-critical">
                    {error.message}
                </Text>
            }
            actions={
                <>
                    <AlertActionButton text="Entendi" />
                    <AlertActionButton
                        text="Copiar detalhes"
                        variant="secondary"
                        onPress={() => {
                            Clipboard.setString(
                                formatPluginSystemErrorPayload(error),
                            )
                        }}
                    />
                </>
            }
        />
    )
}
