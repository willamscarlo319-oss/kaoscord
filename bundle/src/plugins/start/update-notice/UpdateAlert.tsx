import { Design } from '@kaoscord/discord/design'
import type { Update } from './versions'

const { AlertModal, AlertActionButton, Text } = Design

export default function UpdateAlert({
    updates,
    onOpenManager,
    onLater,
}: {
    updates: Update[]
    onOpenManager(): void
    onLater(): void
}) {
    return (
        <AlertModal
            title="Nova versão disponível"
            content={
                <Text variant="text-md/medium" color="text-default">
                    {updates.map(update => (
                        <Text
                            key={update.name}
                            variant="text-md/bold"
                            color="text-default"
                        >
                            {`${update.name} ${update.to} (você tem ${update.from})\n`}
                        </Text>
                    ))}
                    {
                        '\nPara instalar, abra o KaosCord Manager e toque em Reinstalar. Suas contas, plugins e temas continuam salvos.'
                    }
                </Text>
            }
            actions={
                <>
                    <AlertActionButton
                        variant="primary"
                        text="Abrir o KaosCord Manager"
                        onPress={onOpenManager}
                    />
                    <AlertActionButton
                        variant="secondary"
                        text="Depois"
                        onPress={onLater}
                    />
                </>
            }
        />
    )
}
