import { Design } from '@kaoscord/discord/design'
import type { AnyPlugin } from '@kaoscord/plugins/_'

const { AlertModal, AlertActionButton, Text, TableRowGroup, TableRow } = Design

export default function PluginMissingDependenciesAlert({
    plugin,
    dependencies,
    action,
}: {
    plugin: AnyPlugin
    dependencies: { id: string; range: string }[]
    action: () => unknown
}) {
    return (
        <AlertModal
            title="Faltam dependências do plugin"
            content={
                <Text color="text-default">
                    O plugin{' '}
                    <Text variant="text-md/semibold" color="text-default">
                        {plugin.manifest.name}
                    </Text>{' '}
                    precisa de plugins que não estão instalados. Instale-os a
                    partir dos seus repositórios para ativá-lo.
                </Text>
            }
            extraContent={
                <TableRowGroup>
                    {dependencies.map(dep => (
                        <TableRow
                            key={dep.id}
                            label={dep.id}
                            subLabel={`Requer a versão ${dep.range}`}
                        />
                    ))}
                </TableRowGroup>
            }
            actions={
                <>
                    <AlertActionButton
                        text="Pesquisar plugins"
                        variant="primary"
                        onPress={action}
                    />
                    <AlertActionButton text="Cancelar" variant="secondary" />
                </>
            }
        />
    )
}
