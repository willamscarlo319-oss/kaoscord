import {
    lookupModule,
    lookupModules,
    waitForModules,
} from '@kaoscord/modules/finders'
import { FilterScopes } from '@kaoscord/modules/finders/filters'
import { after, before, instead } from '@kaoscord/patcher'
import { noop } from '@kaoscord/utils/callback'
import { getErrorStack } from '@kaoscord/utils/error'
import type { Filter, FilterResult } from '@kaoscord/modules/finders/filters'
import type {
    AfterHook,
    BeforeHook,
    HookOptions,
    InsteadHook,
    UnknownFunction,
    UnpatchFunction,
} from '@kaoscord/patcher/types'

export interface LazyHookOptions extends HookOptions {
    optional?: boolean
}

export type FunctionKey<T> = {
    [K in keyof T]-?: [Extract<T[K], UnknownFunction>] extends [never]
        ? never
        : K
}[keyof T]

type FunctionAt<T, K extends keyof T> = Extract<T[K], UnknownFunction>

export type LazyApply<T> = (value: T) => UnpatchFunction | void

export type LazySource<T> = (emit: (value: T) => void) => () => void

type PatchFunction = (
    parent: any,
    key: PropertyKey,
    hook: any,
    options?: HookOptions,
) => UnpatchFunction

interface Applier<T> {
    apply: LazyApply<T>
    undos: UnpatchFunction[]
}

export class LazyModule<T> {
    readonly every: boolean
    readonly name: string

    private readonly source: LazySource<T>
    private readonly values = new Set<T>()
    private readonly appliers = new Set<Applier<T>>()
    private stop: (() => void) | undefined

    constructor(source: LazySource<T>, every: boolean, name: string) {
        this.source = source
        this.every = every
        this.name = name
    }

    use(apply: LazyApply<T>): UnpatchFunction {
        const applier: Applier<T> = { apply, undos: [] }
        this.appliers.add(applier)

        for (const value of this.values) this.run(applier, value)

        if (!this.stop) {
            this.stop = noop
            const stop = this.source(this.emit)
            if (this.stop === noop) this.stop = stop
            else stop()
        }

        return () => this.undo(applier)
    }

    prop<K extends keyof T>(key: K): LazyModule<NonNullable<T[K]>> {
        return new LazyModule<NonNullable<T[K]>>(
            emit =>
                this.use(value => {
                    const child = value[key]
                    const type = typeof child
                    if (
                        (type === 'object' && child !== null) ||
                        type === 'function'
                    )
                        emit(child as NonNullable<T[K]>)
                    else if (!this.every)
                        reportMissing(this.name, key, 'an object')
                }),
            this.every,
            `${this.name}.${String(key)}`,
        )
    }

    before<K extends FunctionKey<T>>(
        key: K,
        hook: BeforeHook<FunctionAt<T, K>>,
        options?: LazyHookOptions,
    ): UnpatchFunction {
        return this.patch(before, key, hook, options)
    }

    instead<K extends FunctionKey<T>>(
        key: K,
        hook: InsteadHook<FunctionAt<T, K>>,
        options?: LazyHookOptions,
    ): UnpatchFunction {
        return this.patch(instead, key, hook, options)
    }

    after<K extends FunctionKey<T>>(
        key: K,
        hook: AfterHook<FunctionAt<T, K>>,
        options?: LazyHookOptions,
    ): UnpatchFunction {
        return this.patch(after, key, hook, options)
    }

    private patch(
        patch: PatchFunction,
        key: PropertyKey,
        hook: unknown,
        options?: LazyHookOptions,
    ) {
        return this.use(value => {
            if (typeof (value as any)?.[key] === 'function')
                return patch(value, key, hook, options)

            if (!(options?.optional || this.every))
                reportMissing(this.name, key, 'a function')
        })
    }

    private emit = (value: T) => {
        if (this.values.has(value)) return

        this.values.add(value)
        for (const applier of Array.from(this.appliers))
            this.run(applier, value)
    }

    private run(applier: Applier<T>, value: T) {
        if (!this.appliers.has(applier)) return

        try {
            const undo = applier.apply(value)
            if (typeof undo === 'function') applier.undos.push(undo)
        } catch (e) {
            reportError(this.name, e)
        }
    }

    private undo(applier: Applier<T>) {
        if (!this.appliers.delete(applier)) return

        const { undos } = applier
        while (undos.length)
            try {
                undos.pop()!()
            } catch (e) {
                reportError(this.name, e)
            }

        if (!this.appliers.size && this.stop) {
            const { stop } = this
            this.stop = undefined
            this.values.clear()
            stop()
        }
    }
}

export function lazyModule<F extends Filter>(
    filter: F,
): LazyModule<FilterResult<F>> {
    return new LazyModule<FilterResult<F>>(
        DEBUG_trackPending(filter.key, emit => {
            const [exports, id] = lookupModule(
                filter.scope(FilterScopes.Initialized),
            )

            if (id !== undefined) {
                emit(exports)
                return noop
            }

            const unsub = waitForModules(
                filter,
                exports => {
                    unsub()
                    emit(exports)
                },
                { cached: true },
            )

            return unsub
        }),
        false,
        filter.key,
    )
}

export function lazyModules<F extends Filter>(
    filter: F,
): LazyModule<FilterResult<F>> {
    return new LazyModule<FilterResult<F>>(
        DEBUG_trackPending(filter.key, emit => {
            for (const [exports] of lookupModules(
                filter.scope(FilterScopes.Initialized),
            ))
                emit(exports)

            return waitForModules(filter, emit)
        }),
        true,
        filter.key,
    )
}

function reportMissing(name: string, key: PropertyKey, expected: string) {
    nativeLoggingHook(
        `\u001b[33mLazy patch on ${name}: ${String(key)} is not ${expected}\u001b[0m`,
        2,
    )
}

function reportError(name: string, error: unknown) {
    nativeLoggingHook(
        `\u001b[31mLazy patch on ${name} failed:\n${getErrorStack(error)}\u001b[0m`,
        3,
    )
}

function DEBUG_trackPending<T>(
    name: string,
    source: LazySource<T>,
): LazySource<T> {
    if (!__DEV__) return source

    return emit => {
        nativeLoggingHook(
            `\u001b[94mPending lazy module: \u001b[93m${name}\u001b[0m`,
            1,
        )

        const stop = source(value => {
            emit(value)

            nativeLoggingHook(
                `\u001b[32mResolved lazy module: \u001b[33m${name}\u001b[0m with value: \u001b[36m${String(value)}\u001b[0m`,
                1,
            )
        })

        return stop
    }
}
