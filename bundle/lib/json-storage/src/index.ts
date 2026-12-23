import {
    exists as fsExists,
    getConstants,
    readFile,
    rm,
    writeFile,
} from '@kaoscord/modules/native/fs'
import { pluginStorageDirFor } from '@kaoscord/plugins/constants'
import { getErrorStack } from '@kaoscord/utils/error'
import { cloneDeep, mergeDeep } from '@kaoscord/utils/object'
import type { AnyObject, DeepPartial, If } from '@kaoscord/utils/types'

export const pluginStoragePathFor = (id: string, file = 'storage.json') =>
    `${pluginStorageDirFor(id)}/${file}`

export type JsonStorageSubscription<T extends AnyObject = AnyObject> = (
    update: DeepPartial<T>,
    mode: (typeof JsonStorageUpdateMode)[keyof typeof JsonStorageUpdateMode],
) => void

export const JsonStorageUpdateMode = {
    Merge: 0,
    Replace: 1,
    Load: 2,
} as const

const isPlainObject = (value: unknown): value is AnyObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

export function JsonStorage<T extends AnyObject>(
    this: JsonStorage<T>,
    path: string,
    options?: JsonStorageOptions<T>,
) {
    const fullPath = path.startsWith('/')
        ? path
        : `${getConstants().data}/${path}`

    const subscriptions = new Set<JsonStorageSubscription<T>>()
    let writing: Promise<void> = Promise.resolve()
    let reading: Promise<T> | undefined

    this.loaded = false

    this.exists = () => fsExists(fullPath)
    this.delete = async function () {
        await rm(fullPath)
        const success = !(await this.exists())
        if (this.loaded && success) await this.get()
        return success
    }

    this.subscribe = callback => {
        subscriptions.add(callback)
        return () => subscriptions.delete(callback)
    }

    function write(storage: JsonStorage<T>) {
        writing = writing.then(async () => {
            try {
                await writeFile(fullPath, JSON.stringify(storage.cache))
            } catch (e) {
                nativeLoggingHook(
                    `Failed to write storage (${fullPath}): ${getErrorStack(e)}`,
                    2,
                )
            }
        })
        return writing
    }

    function useDefault(storage: JsonStorage<T>) {
        storage.cache = cloneDeep(options?.default ?? {})
        storage.loaded = true
        return storage.cache as T
    }

    async function read(storage: JsonStorage<T>): Promise<T> {
        await writing

        if (!(await storage.exists())) {
            const cache = useDefault(storage)
            await write(storage)
            return cache
        }

        let contents: string
        try {
            contents = await readFile(fullPath)
        } catch (e) {
            nativeLoggingHook(
                `Failed to read storage (${fullPath}): ${getErrorStack(e)}`,
                2,
            )
            return useDefault(storage)
        }

        try {
            const cache = JSON.parse(contents)
            if (!isPlainObject(cache)) throw new Error('Not a JSON object')
            storage.cache = cache
            storage.loaded = true
        } catch (e) {
            nativeLoggingHook(
                `Failed to parse storage (${fullPath}): ${getErrorStack(e)}`,
                2,
            )
            const cache = useDefault(storage)
            await write(storage)
            return cache
        }

        for (const sub of subscriptions)
            sub(storage.cache as DeepPartial<T>, JsonStorageUpdateMode.Load)
        return storage.cache as T
    }

    this.get = function () {
        reading ??= read(this).finally(() => {
            reading = undefined
        })
        return reading
    }

    this.set = async function (value: any, replace?: boolean) {
        if (!this.cache) await this.get()
        if (replace) this.cache = value as T
        else mergeDeep(this.cache as T, value as DeepPartial<T>)

        await write(this)

        for (const sub of subscriptions)
            sub(
                value,
                replace
                    ? JsonStorageUpdateMode.Replace
                    : JsonStorageUpdateMode.Merge,
            )
    }

    if (options?.load) void this.get()
}

JsonStorage.prototype.use = () => {
    throw new Error('JsonStorage#use can only be called after the init stage!')
}

export function getJsonStorage<T extends AnyObject = AnyObject>(
    path: string,
    options?: JsonStorageOptions<T>,
): JsonStorage<T> {
    const storage: JsonStorage<T> = Object.create(JsonStorage.prototype)
    JsonStorage.call(storage, path, options)

    return storage
}

export interface JsonStorageOptions<T extends AnyObject = AnyObject> {
    default?: T
    load?: boolean
}

export type UseJsonStorageFilter<T extends AnyObject = AnyObject> = (
    ...params: Parameters<JsonStorageSubscription<T>>
) => any

export interface JsonStorage<T extends AnyObject> {
    loaded: boolean
    cache?: T | AnyObject
    use(filter?: UseJsonStorageFilter<T>): T | undefined
    subscribe(callback: JsonStorageSubscription<T>): () => void
    get(): Promise<T>
    set(value: DeepPartial<T>): Promise<void>
    set<Replace extends boolean>(
        value: If<Replace, T, DeepPartial<T>>,
        replace: Replace,
    ): Promise<void>
    exists(): Promise<boolean>
    delete(): Promise<boolean>
}
