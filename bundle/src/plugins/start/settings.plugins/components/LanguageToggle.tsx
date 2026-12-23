import { Design } from '@kaoscord/discord/design'
import { setPluginLanguage, usePluginLanguage } from '../utils/preferences'
import type { PluginLanguage } from '../utils/language'

const Languages: { value: PluginLanguage; label: string }[] = [
    { value: 'pt', label: 'Português' },
    { value: 'en', label: 'English' },
]

export default function LanguageToggle() {
    const current = usePluginLanguage()

    return (
        <>
            {Languages.map(({ value, label }) => (
                <Design.Button
                    key={value}
                    size="sm"
                    variant={value === current ? 'primary' : 'secondary'}
                    text={label}
                    accessibilityLabel={`Mostrar os plugins em ${label}`}
                    onPress={() => setPluginLanguage(value)}
                />
            ))}
        </>
    )
}
