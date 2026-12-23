export const UpdateInterval = 60 * 60 * 1000

export interface AutoUpdateSettings {
    autoUpdate: boolean
    lastUpdateCheck?: number
    lastUpdateAttempt?: number
}

export function autoUpdateDue(settings: AutoUpdateSettings, now: number) {
    if (!settings.autoUpdate) return false
    const last = Math.max(
        settings.lastUpdateCheck ?? 0,
        settings.lastUpdateAttempt ?? 0,
    )
    return now - last >= UpdateInterval
}

export function updatedText(
    installed: readonly string[],
    nameOf: (id: string) => string,
): string | null {
    const ids = [...new Set(installed)]
    if (!ids.length) return null
    if (ids.length === 1) return `${nameOf(ids[0]!)} foi atualizado`
    return `${ids.length} plugins foram atualizados`
}
