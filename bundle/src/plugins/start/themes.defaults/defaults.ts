export const DefaultPacks = [
    'kaoscord.themes.colors',
    'kaoscord.themes.fonts',
] as const

export interface DefaultsDeps {
    done(): boolean
    markDone(): void
    isInstalled(id: string): boolean
    install(ids: string[]): Promise<unknown>
}

export type DefaultsResult = 'skipped' | 'installed' | 'failed'

export async function installDefaults(
    deps: DefaultsDeps,
): Promise<DefaultsResult> {
    if (deps.done()) return 'skipped'

    const missing = DefaultPacks.filter(id => !deps.isInstalled(id))
    if (!missing.length) {
        deps.markDone()
        return 'skipped'
    }

    try {
        await deps.install(missing)
    } catch {
        return 'failed'
    }

    deps.markDone()
    return 'installed'
}
