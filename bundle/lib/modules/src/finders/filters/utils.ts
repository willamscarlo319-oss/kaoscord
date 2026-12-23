import { isModuleInitialized } from '@kaoscord/modules/metro/utils'
import { getErrorStack } from '@kaoscord/utils/error'
import { allOf, anyOf } from './composite'
import { FilterScopes } from './constants'
import type { Metro } from '@kaoscord/modules/types'
import type {
    DefaultFilterInfo,
    FilterInfo,
    FilterScope,
    FilterScopeValue,
} from './constants'

export type FilterResult<F> = F extends Filter<infer I> ? I['Result'] : never

export type FilterInfoOf<F> = F extends Filter<infer I> ? I : FilterInfo

declare const FilterInfoBrand: unique symbol

export interface FilterBase<Info extends FilterInfo = DefaultFilterInfo> {
    (
        id: Metro.ModuleID,
        exports?: Metro.ModuleExports,
        initialized?: boolean,
    ): boolean
    key: string
    scopes: FilterScopeValue
    readonly [FilterInfoBrand]?: Info
}

export type Filter<Info extends FilterInfo = DefaultFilterInfo> =
    FilterHelpers<Info> & FilterBase<Info>

export type MergeFilterInfo<I1 extends FilterInfo, I2 extends FilterInfo> = {
    Result: I1['Result'] & I2['Result']
    Scopes: [...I1['Scopes'], ...I2['Scopes']]
}

export type UnionFilterInfo<I1 extends FilterInfo, I2 extends FilterInfo> = {
    Result: I1['Result'] | I2['Result']
    Scopes: [...I1['Scopes'], ...I2['Scopes']]
}

export interface FilterHelpers<Info extends FilterInfo = DefaultFilterInfo> {
    keyAs<T extends FilterBase<any>>(this: T, key: string): T
    and<T extends FilterBase<any>, F extends FilterBase<any>>(
        this: T,
        filter: F,
    ): Filter<MergeFilterInfo<Info, FilterInfoOf<F>>>
    or<T extends Filter<Info>, F extends FilterBase<any>>(
        this: T,
        filter: F,
    ): Filter<UnionFilterInfo<Info, FilterInfoOf<F>>>
    // biome-ignore format: Preserve special property name syntax for 'new' keyword
    'new'(this: Filter<Info>): Filter<Info>
    scope<T extends Filter<Info>, const S extends FilterScope[]>(
        this: T,
        ...scopes: S
    ): Filter<Info & { Scopes: S }>
}

export type FilterGenerator<G extends (...args: any[]) => Filter> = G & {
    keyFor(args: Parameters<G>): string
    defaultScopesFor(args: Parameters<G>): FilterScopeValue
}

const Helpers: FilterHelpers = Object.setPrototypeOf(
    {
        keyAs(key) {
            this.key = key
            return this
        },
        and(filter) {
            return allOf(this, filter)
        },
        or(filter) {
            return anyOf(this, filter)
        },
        new() {
            const newFilter = ((
                id: Metro.ModuleID,
                exports?: Metro.ModuleExports,
                initialized?: boolean,
            ) => this(id, exports, initialized)) as typeof this

            Object.assign(newFilter, this)

            return Object.setPrototypeOf(newFilter, Helpers)
        },
        scope(...scopes) {
            const filter = this.new()
            filter.scopes = 0
            for (const scope of scopes) filter.scopes |= scope
            return filter as Filter<
                FilterInfoOf<typeof filter> & { Scopes: typeof scopes }
            >
        },
    } satisfies FilterHelpers,
    Function.prototype,
)

export function createFilterGenerator<A extends any[]>(
    filter: (
        args: A,
        id: Metro.ModuleID,
        exports: Metro.ModuleExports,
        initialized: boolean,
    ) => boolean,
    keyFor: (args: A) => string,
    defaultScopesFor?: ((args: A) => FilterScopeValue) | FilterScopeValue,
): FilterGenerator<(...args: A) => Filter>

export function createFilterGenerator<A extends any[]>(
    filter: (args: A, id: Metro.ModuleID) => boolean,
    keyFor: (args: A) => string,
    defaultScopesFor?: ((args: A) => FilterScopeValue) | FilterScopeValue,
): FilterGenerator<(...args: A) => Filter>

export function createFilterGenerator<A extends any[]>(
    filter: (
        args: A,
        id: Metro.ModuleID,
        exports: Metro.ModuleExports,
        initialized: boolean,
    ) => boolean,
    keyFor: (args: A) => string,
    defaultScopesFor?: ((args: A) => FilterScopeValue) | FilterScopeValue,
): FilterGenerator<(...args: A) => Filter> {
    type GeneratorType = ReturnType<typeof createFilterGenerator<A>>

    const defaultScopes = defaultScopesFor ?? FilterScopes.Initialized
    const isDefaultScopesStatic = typeof defaultScopes === 'number'

    const generator: GeneratorType = (...args: A) => {
        const filter_ = ((
            id: Metro.ModuleID,
            exports?: Metro.ModuleExports,
            initialized: boolean = Boolean(isModuleInitialized(id)),
        ) => {
            try {
                return filter(args, id, exports, initialized)
            } catch (e) {
                DEBUG_warnFilterThrown(id, keyFor(args), e)
                return false
            }
        }) as ReturnType<GeneratorType>

        filter_.key = keyFor(args)
        filter_.scopes = isDefaultScopesStatic
            ? defaultScopes
            : defaultScopes(args)

        Object.defineProperty(filter_, 'name', {
            value: `Filter(${filter_.key})`,
        })

        return Object.setPrototypeOf(filter_, Helpers)
    }

    generator.defaultScopesFor = isDefaultScopesStatic
        ? () => defaultScopes
        : defaultScopes

    generator.keyFor = keyFor

    return generator
}

function DEBUG_warnFilterThrown(
    id: Metro.ModuleID,
    key: string,
    error: unknown,
) {
    nativeLoggingHook(
        `\u001b[31mFilter ${key} threw an error for module ${id}:\n${getErrorStack(error)}\u001b[0m`,
        3,
    )
}
