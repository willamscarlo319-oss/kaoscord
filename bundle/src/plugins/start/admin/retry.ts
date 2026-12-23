export const RetryDelays = [10_000, 30_000, 60_000, 5 * 60_000]

export function createRetry(work: () => Promise<unknown>) {
    let attempt = 0
    let run = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const stop = () => {
        run++
        clearTimeout(timer)
        timer = undefined
    }

    const step = async (current: number) => {
        try {
            await work()
        } catch {
            if (current !== run) return
            const delay =
                RetryDelays[Math.min(attempt++, RetryDelays.length - 1)]
            timer = setTimeout(() => void step(current), delay)
        }
    }

    return {
        start() {
            stop()
            attempt = 0
            void step(run)
        },
        stop,
    }
}
