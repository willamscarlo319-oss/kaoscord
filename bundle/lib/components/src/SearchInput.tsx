import { Design } from '@kaoscord/discord/design'
import { lookupGeneratedIconComponent } from '@kaoscord/utils/discord'
import type { DiscordModules } from '@kaoscord/discord/types'

const MagnifyingGlassIcon = lookupGeneratedIconComponent('MagnifyingGlassIcon')

export default function SearchInput(
    props: DiscordModules.Components.TextInputProps,
) {
    return (
        <Design.TextInput
            leadingIcon={MagnifyingGlassIcon}
            placeholder="Pesquisar"
            returnKeyType="search"
            size="md"
            {...props}
        />
    )
}
