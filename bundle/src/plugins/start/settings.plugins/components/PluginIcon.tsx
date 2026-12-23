import { getAssetIdByName } from '@kaoscord/assets'
import { Tokens } from '@kaoscord/discord/common/tokens'
import { Design } from '@kaoscord/discord/design'
import { Image } from 'react-native'
import type { PluginIconProps } from '../api'

const PuzzlePieceIcon = getAssetIdByName('PuzzlePieceIcon', 'png')!

export function PluginIcon({
    icon,
    defaultIcon = PuzzlePieceIcon,
    size = 20,
    danger = false,
    tintColor,
    style,
}: PluginIconProps) {
    const styles = usePluginIconStyles()
    const dataUrl = icon?.startsWith('data:')

    return (
        <Image
            source={
                dataUrl
                    ? { uri: icon }
                    : icon
                      ? (getAssetIdByName(icon) ?? defaultIcon)
                      : defaultIcon
            }
            style={[
                !dataUrl &&
                    (danger
                        ? styles.danger
                        : tintColor
                          ? { tintColor }
                          : styles.icon),
                { width: size, height: size },
                style,
            ]}
        />
    )
}

const usePluginIconStyles = Design.createStyles({
    icon: {
        tintColor: Tokens.default.colors.TEXT_STRONG,
    },
    danger: {
        tintColor: Tokens.default.colors.TEXT_FEEDBACK_CRITICAL,
    },
})
