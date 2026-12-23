import { getAssetIdByName } from '@kaoscord/assets'
import { Design } from '@kaoscord/discord/design'
import { SettingListRenderer } from '@kaoscord/discord/modules/settings/renderer'
import { ReactNativeSafeAreaContext } from '@kaoscord/externals/react-native-safe-area-context'
import { Linking, ScrollView, View } from 'react-native'
import { Setting } from '../constants'

const { Button, Card, Stack, Text } = Design

export default function KaosCordSettingScreen() {
    const { bottom } = ReactNativeSafeAreaContext.useSafeAreaInsets()

    return (
        <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 16 + bottom }}
        >
            <Stack spacing={0}>
                <View style={{ padding: 16, paddingBottom: 0 }}>
                    <DonateCard />
                </View>
                <View>
                    <SettingListRenderer.SettingsList
                        node={{
                            type: 'list',
                            sections: [
                                {
                                    label: 'KaosCord',
                                    settings: [
                                        Setting.KaosCordVersion,
                                        Setting.LoaderVersion,
                                        ...(__BUILD_DISCORD_SERVER_URL__
                                            ? [Setting.KaosCordDiscord]
                                            : []),
                                        Setting.KaosCordSourceRepository,
                                        Setting.KaosCordLicense,
                                    ],
                                },
                                {
                                    label: 'Ações',
                                    settings: [
                                        Setting.Reload,
                                        Setting.KaosCordEnterRecoveryMode,
                                    ],
                                },
                            ],
                        }}
                    />
                </View>
            </Stack>
        </ScrollView>
    )
}

function DonateCard() {
    return (
        <Card>
            <Stack spacing={16}>
                <Stack spacing={6}>
                    <Text variant="heading-lg/semibold">Apoie o KaosCord</Text>
                    <Text variant="text-md/medium">
                        Você pode apoiar o desenvolvimento do KaosCord fazendo
                        uma doação ou contribuindo!
                    </Text>
                </Stack>
                <Stack spacing={12} direction="horizontal">
                    {__BUILD_DONATE_URL__ && (
                        <Button
                            size="sm"
                            icon={getAssetIdByName('HeartIcon')}
                            text="Doar"
                            variant="primary"
                            onPress={() =>
                                Linking.openURL(__BUILD_DONATE_URL__)
                            }
                        />
                    )}
                    <Button
                        size="sm"
                        icon={getAssetIdByName('HandRequestSpeakIcon')}
                        text="Contribuir"
                        variant="secondary"
                        onPress={() =>
                            Linking.openURL(__BUILD_SOURCE_REPOSITORY_URL__)
                        }
                    />
                </Stack>
            </Stack>
        </Card>
    )
}
