import { callNativeMethod, callNativeMethodSync } from '@kaoscord/modules/native'

export function readFile(path: string) {
    return callNativeMethod('kaoscord.fs.read', [path])
}

export function writeFile(path: string, data: string) {
    return callNativeMethod('kaoscord.fs.write', [path, data])
}

export function exists(path: string) {
    return callNativeMethod('kaoscord.fs.exists', [path])
}

export function rm(path: string) {
    return callNativeMethod('kaoscord.fs.delete', [path])
}

export function existsSync(path: string) {
    return callNativeMethodSync('kaoscord.fs.exists', [path])
}

export function readFileSync(path: string) {
    return callNativeMethodSync('kaoscord.fs.read', [path])
}

export function writeFileSync(path: string, data: string) {
    return callNativeMethodSync('kaoscord.fs.write', [path, data])
}

export function rmSync(path: string) {
    return callNativeMethodSync('kaoscord.fs.delete', [path])
}

export function deleteFileSync(path: string) {
    return callNativeMethodSync('kaoscord.fs.delete', [path])
}

export function getConstants() {
    return callNativeMethodSync('kaoscord.fs.getConstants', [])
}

declare module '@kaoscord/modules/native' {
    export interface NativeMethods {
        'kaoscord.fs.getConstants': [
            [],
            {
                data: string
                files: string
                cache: string
            },
        ]
        'kaoscord.fs.read': [[path: string], string]
        'kaoscord.fs.write': [[path: string, data: string], void]
        'kaoscord.fs.exists': [[path: string], boolean]
        'kaoscord.fs.delete': [[path: string], boolean]
    }
}
