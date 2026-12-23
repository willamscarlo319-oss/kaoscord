export function createFreshTracker(
    initial: string[] | undefined,
    save: (ids: string[]) => void,
) {
    const seen = new Set(initial)
    const fresh = new Set<string>()
    const firstRun = initial === undefined

    return {
        mark(ids: Iterable<string>): ReadonlySet<string> {
            let changed = false
            for (const id of ids) {
                if (seen.has(id)) continue
                seen.add(id)
                if (!firstRun) fresh.add(id)
                changed = true
            }
            if (changed) save([...seen])
            return fresh
        },
    }
}
