export interface PluginOverviewEntry {
    enabled: boolean
    failed: boolean
}

export type QuickFilter = 'all' | 'enabled' | 'disabled' | 'failed'

export const QuickFilters: Record<
    QuickFilter,
    { label: string; match(entry: PluginOverviewEntry): boolean }
> = {
    all: { label: 'Todos', match: () => true },
    enabled: { label: 'Ativos', match: entry => entry.enabled },
    disabled: { label: 'Desativados', match: entry => !entry.enabled },
    failed: { label: 'Com erro', match: entry => entry.failed },
}

export function summarizePlugins(entries: PluginOverviewEntry[]) {
    return {
        installed: entries.length,
        enabled: entries.filter(entry => entry.enabled).length,
        failed: entries.filter(entry => entry.failed).length,
    }
}

export type PluginRow<T> =
    | { type: 'header'; key: string; title: string }
    | { type: 'plugin'; key: string; item: T }

export function buildPluginRows<T>(
    items: T[],
    isEnabled: (item: T) => boolean,
    keyOf: (item: T) => string,
    grouped: boolean,
): PluginRow<T>[] {
    const rows = (list: T[]) =>
        list.map(item => ({ type: 'plugin' as const, key: keyOf(item), item }))
    if (!grouped) return rows(items)

    const enabled = items.filter(isEnabled)
    const disabled = items.filter(item => !isEnabled(item))
    return [
        ...(enabled.length
            ? [
                  {
                      type: 'header' as const,
                      key: 'header:enabled',
                      title: `Ativos (${enabled.length})`,
                  },
                  ...rows(enabled),
              ]
            : []),
        ...(disabled.length
            ? [
                  {
                      type: 'header' as const,
                      key: 'header:disabled',
                      title: `Desativados (${disabled.length})`,
                  },
                  ...rows(disabled),
              ]
            : []),
    ]
}

export function createKnownSettings(
    initial: string[],
    save: (ids: string[]) => void,
) {
    const ids = new Set(initial)
    return {
        has: (id: string) => ids.has(id),
        remember(id: string) {
            if (ids.has(id)) return
            ids.add(id)
            save([...ids])
        },
        forget(id: string) {
            if (!ids.delete(id)) return
            save([...ids])
        },
    }
}
