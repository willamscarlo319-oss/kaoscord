import { Design } from '@kaoscord/discord/design'
import { RootNavigationRef } from '@kaoscord/discord/modules/main_tabs_v2'
import { RouteNames } from '../constants'
import type { AnyPlugin } from '@kaoscord/plugins/_'

const { AlertModal, AlertActionButton, Text } = Design

export default function PluginsFailedToStartAlert({
    plugins,
}: {
    plugins: AnyPlugin[]
}) {
    const navigation = RootNavigationRef.getRootNavigationRef()

    return (
        <AlertModal
            title="Não foi possível iniciar plugins"
            content={
                <Text variant="text-md/medium" color="text-default">
                    Os seguintes plugins tiveram erros ao iniciar:
                    {'\n'}
                    {plugins.map((plugin, index) => (
                        <>
                            {index ? ', ' : null}
                            <Text
                                key={plugin.manifest.id}
                                variant="text-md/bold"
                                color="text-default"
                            >
                                {plugin.manifest.name}
                            </Text>
                        </>
                    ))}
                </Text>
            }
            actions={
                <>
                    <AlertActionButton
                        variant="primary"
                        text="Ver plugins com falha"
                        onPress={() => {
                            const params = {
                                filter: ['Com erros'],
                            }

                            if (
                                navigation.getCurrentRoute()?.name ===
                                RouteNames.KaosCordPlugins
                            )
                                navigation.setParams(params)
                            else
                                navigation.navigate('settings', {
                                    screen: RouteNames.KaosCordPlugins,
                                    params,
                                })
                        }}
                    />
                    <AlertActionButton variant="secondary" text="Entendi" />
                </>
            }
        />
    )
}
