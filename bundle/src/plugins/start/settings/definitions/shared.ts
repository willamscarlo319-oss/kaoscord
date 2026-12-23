import { ToastActionCreators } from '@kaoscord/discord/actions'
import { Clipboard } from '@kaoscord/externals/react-native-clipboard'
import { ReactNative } from '@kaoscord/react'
import { lookupGeneratedIconComponent } from '@kaoscord/utils/discord'
import type { SettingsItem } from '@kaoscord/discord/modules/settings'

const CopyIcon = lookupGeneratedIconComponent('CopyIcon')

export const CopyableSetting = (
    item: Omit<SettingsItem, 'type' | 'onClick'>,
    description: () => string,
): SettingsItem => ({
    ...item,
    useDescription: item.useDescription ?? (() => description()),
    type: 'pressable',
    onPress() {
        Clipboard.setString(description())
        ToastActionCreators.open('KAOSCORD_SETTING_COPIED', {
            text: 'Copiado para a área de transferência',
            icon: CopyIcon,
        })
    },
})

export const getRNVersion = () => {
    const { major, minor, patch, prerelease } =
        ReactNative.Platform.constants.reactNativeVersion
    return `${major}.${minor}.${patch}${prerelease ? `-${prerelease}` : ''}`
}
