const DISCORD_EPOCH = 1420070400000n

export function createNonce(now: number): string {
    return ((BigInt(now) - DISCORD_EPOCH) << 22n).toString()
}

export function withNonce<T extends { nonce?: string }>(
    options: T | undefined,
    now: number,
): T & { nonce: string } {
    return {
        ...(options as T),
        nonce: options?.nonce ?? createNonce(now),
    }
}

export function withNonceArgs(
    args: readonly unknown[],
    now: number,
): unknown[] {
    const next = [...args]
    next[3] = withNonce(args[3] as { nonce?: string } | undefined, now)
    return Array.from(next)
}
