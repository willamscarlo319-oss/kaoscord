import {
    isPluginSystemErrorPayload,
    PluginErrorCodes,
} from '@kaoscord/plugins/_/errors'

export interface UpdateResult {
    installed: string[]
    pending: string[]
    errors: { id: string; error: unknown }[]
}

export interface UpdateDeps {
    update(ids: string[]): Promise<UpdateResult>
    refresh(): Promise<unknown>
    wait(ms: number): Promise<unknown>
}

const MaxAttempts = 5
const BaseRetryDelay = 1000

export function isRetryable(error: unknown) {
    if (!isPluginSystemErrorPayload(error)) return false
    if (error.code === PluginErrorCodes.InstallFailed) return true
    if (error.code !== PluginErrorCodes.ResolveFailed) return false

    const details = error.details
    return (
        details?.type === 'unavailable' ||
        (details?.type === 'unresolved' && details.reason === 'unavailable')
    )
}

export async function updateWithRetries(
    ids: string[],
    { update, refresh, wait }: UpdateDeps,
): Promise<UpdateResult> {
    let result = await update(ids)

    for (let attempt = 1; attempt < MaxAttempts; attempt++) {
        const retryable = result.errors.filter(({ error }) =>
            isRetryable(error),
        )
        if (!retryable.length) break

        await wait(BaseRetryDelay * 2 ** (attempt - 1))
        await refresh()

        const retry = await update(retryable.map(e => e.id))
        result = {
            installed: [...result.installed, ...retry.installed],
            pending: [...result.pending, ...retry.pending],
            errors: [
                ...result.errors.filter(e => !retryable.includes(e)),
                ...retry.errors,
            ],
        }
    }

    return result
}
