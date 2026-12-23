import { Design } from '@kaoscord/discord/design'
import type { Repo } from '@kaoscord/plugins/_/repositories'

const { AlertModal, AlertActionButton, Text } = Design

export default function RepoRemoveConfirmationAlert({
    repo,
    action,
}: {
    repo: Repo
    action: () => Promise<void> | void
}) {
    return (
        <AlertModal
            title="Remover o repositório?"
            content={
                <Text color="text-default">
                    <Text variant="text-md/semibold" color="text-default">
                        {repo.name ?? repo.url}
                    </Text>{' '}
                    será removido.
                </Text>
            }
            actions={
                <>
                    <AlertActionButton
                        onPress={action}
                        text="Remover"
                        variant="destructive"
                    />
                    <AlertActionButton text="Cancelar" variant="secondary" />
                </>
            }
        />
    )
}
