export interface InstallDeps<P> {
    get(id: string): P | undefined
    plan(id: string): Promise<unknown>
    install(plan: unknown): Promise<unknown>
    refresh(): Promise<unknown>
    isRetryable(error: unknown): boolean
    resync(): Promise<unknown>
    waitFor(id: string): Promise<P>
    isEnabled(plugin: P): boolean
    enable(plugin: P): Promise<unknown>
    start(plugin: P): Promise<unknown>
}

function messageOf(error: unknown) {
    return error instanceof Error ? error.message : String(error)
}

export async function installAndStart<P>(ids: string[], deps: InstallDeps<P>) {
    const errors: unknown[] = []
    const failed = new Set<string>()
    let refreshed = false

    const planOf = async (id: string) => {
        try {
            return await deps.plan(id)
        } catch (error) {
            if (refreshed || !deps.isRetryable(error)) throw error
            refreshed = true
            await deps.refresh().catch(() => {})
            return deps.plan(id)
        }
    }

    for (const id of ids) {
        if (deps.get(id)) continue
        try {
            await deps.install(await planOf(id))
        } catch (error) {
            errors.push(error)
            failed.add(id)
        }
    }

    if (failed.size < ids.length) await deps.resync()

    for (const id of ids) {
        if (failed.has(id)) continue
        try {
            const plugin = await deps.waitFor(id)
            if (deps.isEnabled(plugin)) continue
            await deps.enable(plugin)
            await deps.start(plugin)
        } catch (error) {
            errors.push(error)
        }
    }

    if (errors.length) throw new Error(errors.map(messageOf).join('; '))
}
