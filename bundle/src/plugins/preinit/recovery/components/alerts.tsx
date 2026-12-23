import { Design } from '@kaoscord/discord/design'
import { RootNavigationRef } from '@kaoscord/discord/modules/main_tabs_v2'
import { getBridgeInfo } from '@kaoscord/modules/native'
import { RouteNames } from '~plugins/start/settings.plugins/constants'

export function RecoveryModal() {
    const navigation = RootNavigationRef.getRootNavigationRef()

    return (
        <Design.AlertModal
            title="Modo de recuperação"
            content={
                'Você está usando só os plugins padrão. Outros plugins não podem ser iniciados no modo de recuperação.\n\nDesative ou desinstale os plugins que podem estar causando problemas e recarregue o app para sair do modo de recuperação.'
            }
            actions={
                <>
                    <Design.AlertActionButton
                        variant="primary"
                        text="Ver plugins"
                        onPress={() => {
                            navigation.navigate('settings', {
                                screen: RouteNames.KaosCordPlugins,
                            })
                        }}
                    />
                    <Design.AlertActionButton
                        variant="secondary"
                        text="Entendi"
                    />
                </>
            }
        />
    )
}

export function LoaderOutdatedModal() {
    const info = getBridgeInfo()
    if (!info) throw new Error('Failed to get native bridge info')

    return (
        <Design.AlertModal
            title="Carregador desatualizado"
            content={`Seu carregador está desatualizado. Atualize para a versão mais recente para receber correções e garantir a compatibilidade com todos os plugins.\n\nVocê está usando ${info.name} v${info.version}`}
            actions={
                <Design.AlertActionButton variant="primary" text="Entendi" />
            }
        />
    )
}
