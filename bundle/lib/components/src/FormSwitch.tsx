import { FormSwitch as Switch } from '@kaoscord/discord/design'
import { View } from 'react-native'
import { styles } from './_internal'
import type { DiscordModules } from '@kaoscord/discord/types'

export default function FormSwitch(
    props: DiscordModules.Components.FormSwitchProps,
) {
    return (
        <View style={props.disabled && styles.disabled}>
            <Switch {...props} />
        </View>
    )
}
