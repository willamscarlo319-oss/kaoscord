import { callNativeMethodSync } from '@kaoscord/modules/native'

export function reloadApp() {
    callNativeMethodSync('kaoscord.app.reload', [])
}

export function openManager(): boolean {
    try {
        return callNativeMethodSync('kaoscord.app.openManager', []) === true
    } catch {
        return false
    }
}

declare module '@kaoscord/modules/native' {
    interface NativeMethods {
        'kaoscord.app.reload': [[], null]
        'kaoscord.app.openManager': [[], boolean]
    }
}
