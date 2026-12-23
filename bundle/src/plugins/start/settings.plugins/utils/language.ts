export type PluginLanguage = 'pt' | 'en'

export interface LocalizedText {
    name?: string | null
    description?: string | null
}

export interface Localizable {
    name: string
    description: string
    i18n?: Record<string, LocalizedText | undefined>
}

const pick = (value: string | null | undefined, fallback: string) =>
    value?.trim() ? value : fallback

export function localize(
    { name, description, i18n }: Localizable,
    language: PluginLanguage,
) {
    const text = language === 'pt' ? undefined : i18n?.[language]
    return {
        name: pick(text?.name, name),
        description: pick(text?.description, description),
    }
}

export function createLanguage(
    initial: string | undefined,
    save: (language: PluginLanguage) => void,
) {
    let current: PluginLanguage = initial === 'en' ? 'en' : 'pt'
    const listeners = new Set<() => void>()

    return {
        get: () => current,
        set(language: PluginLanguage) {
            if (language === current) return
            current = language
            save(language)
            for (const listener of listeners) listener()
        },
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
    }
}
