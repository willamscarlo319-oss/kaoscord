export const ReloadPromptDelay = 1500

interface ReloadPromptOptions {
    pending(): string[]
    show(ids: string[]): void
}

export function createReloadPrompt({ pending, show }: ReloadPromptOptions) {
    let shown = false
    let holds = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const flush = () => {
        timer = undefined
        if (shown || holds) return
        const ids = pending()
        if (!ids.length) return
        shown = true
        show(ids)
    }

    const request = () => {
        if (shown || holds) return
        clearTimeout(timer)
        timer = setTimeout(flush, ReloadPromptDelay)
    }

    return {
        request,
        async hold<T>(work: () => Promise<T>): Promise<T> {
            holds++
            try {
                return await work()
            } finally {
                holds--
                request()
            }
        },
    }
}
