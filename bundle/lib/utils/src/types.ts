export type Nullish = null | undefined
export type If<T, Then, Else> = T extends true ? Then : Else
export type Not<T extends boolean> = T extends true ? false : true
export type AnyObject = Record<PropertyKey, any>
export type AnyFunction = (...args: any[]) => any
export type LogicalOr<T1, T2> = T1 extends true
    ? true
    : T2 extends true
      ? true
      : false
export type LogicalAnd<T1, T2> = T1 extends true
    ? T2 extends true
        ? true
        : false
    : false
export type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends AnyObject ? DeepPartial<T[K]> : T[K]
}
export type ExtractPredicate<T> = T extends (arg: any) => arg is infer R
    ? R
    : never
export type KeyWithType<O extends AnyObject, T> = {
    [K in keyof O]: O[K] extends T ? K : never
}[keyof O]

export interface PreInitPluginApiUtils {
    bitset: typeof import('@kaoscord/utils/bitset')
    callback: typeof import('@kaoscord/utils/callback')
    error: typeof import('@kaoscord/utils/error')
    modules: {
        lazy: typeof import('@kaoscord/utils/modules/lazy')
    }
    object: typeof import('@kaoscord/utils/object')
    promise: typeof import('@kaoscord/utils/promise')
    proxy: typeof import('@kaoscord/utils/proxy')
    tree: typeof import('@kaoscord/utils/tree')
    react: typeof import('@kaoscord/utils/react')
    discord: unknown
}

export interface PluginApiUtils extends PreInitPluginApiUtils {
    discord: typeof import('@kaoscord/utils/discord')
}

declare module '@kaoscord/plugins/types' {
    export interface UnscopedPreInitPluginApi {
        utils: PreInitPluginApiUtils
    }

    export interface UnscopedInitPluginApi {
        utils: PluginApiUtils
    }
}
