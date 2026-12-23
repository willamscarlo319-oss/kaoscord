import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { AlertActionCreators } from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { useEffect, useState } from 'react'
import { ScrollView, useWindowDimensions } from 'react-native'
import { LicenseFallbackURL } from '~/constants'
import { Setting } from '../constants'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const KaosCordLicenseSetting: SettingsItem = {
    parent: Setting.KaosCord,
    IconComponent: () => <TableRowAssetIcon name="FileIcon" />,
    useTitle: () => 'Licença',
    onPress: () => {
        AlertActionCreators.openAlert('kaoscord-license', <LicenseAlert />)
    },
    type: 'pressable',
}

export default KaosCordLicenseSetting

const trimStart = (text: string) => text.replaceAll(/^ +/gm, '')

function LicenseAlert() {
    const { height } = useWindowDimensions()
    const [license, setLicense] = useState<string | null>(null)

    useEffect(() => {
        fetch(__BUILD_LICENSE_URL__)
            .then(response => {
                if (!response.ok) {
                    throw new Error(
                        `Failed to fetch license: ${response.statusText}`,
                    )
                }
                return response.text()
            })
            .then(trimStart)
            .then(setLicense)
            .catch(() => {
                fetch(LicenseFallbackURL)
                    .then(response => response.text())
                    .then(trimStart)
                    .then(setLicense)
                    .catch(error => {
                        console.error(
                            'Failed to fetch fallback license:',
                            error,
                        )
                        setLicense('Não foi possível carregar a licença.')
                    })
            })
    }, [])

    return (
        <Design.AlertModal
            title="Licença"
            content={
                <ScrollView
                    fadingEdgeLength={32}
                    style={{ height: height * 0.75 }}
                >
                    <Design.Text
                        variant="text-sm/medium"
                        color="text-muted"
                        selectable
                        style={{ textAlign: 'left' }}
                    >
                        {license ?? 'Carregando...'}
                    </Design.Text>
                </ScrollView>
            }
            actions={
                <Design.AlertActionButton text="Fechar" variant="secondary" />
            }
        />
    )
}
