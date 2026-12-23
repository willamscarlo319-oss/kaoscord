export function createRemountScheduler(remount: () => void) {
    let pending = false
    let inSettings = false

    const flush = () => {
        if (!pending) return
        pending = false
        try {
            remount()
        } catch {}
    }

    return {
        request() {
            pending = true
            if (!inSettings) flush()
        },
        setInSettings(value: boolean) {
            inSettings = value
            if (!value) flush()
        },
    }
}
