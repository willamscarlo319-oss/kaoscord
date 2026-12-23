import { getInitializedModuleExports } from '@kaoscord/modules/metro/utils'
import { FilterScopes } from '.'
import { NamespaceOnlyMark } from './_internal'
import { createFilterGenerator } from './utils'
import type {
    Filter,
    FilterBase,
    FilterGenerator,
    FilterInfoOf,
    FilterScopeValue,
    MergeFilterInfo,
    UnionFilterInfo,
} from '.'
import type { MaybeNamespaceOnly } from './_internal'

const canFilterUninitialized = (scopes: FilterScopeValue) =>
    Boolean(scopes & FilterScopes.Uninitialized)

const compositeHandler = <G extends (a: FilterBase, b: FilterBase) => any>(
    directHandler: G,
    prefilteredHandler: G,
) =>
    ((a, b) => {
        const ea = canFilterUninitialized(a.scopes)
        return ea === canFilterUninitialized(b.scopes)
            ? directHandler(a, b)
            : ea
              ? prefilteredHandler(b, a)
              : prefilteredHandler(a, b)
    }) as G

const compositeArrayHandler = <
    G extends (args: [a: FilterBase, b: FilterBase]) => any,
>(
    directHandler: G,
    prefilteredHandler: G,
) =>
    (([a, b]) => {
        const ea = canFilterUninitialized(a.scopes)
        return ea === canFilterUninitialized(b.scopes)
            ? directHandler([a, b])
            : ea
              ? prefilteredHandler([b, a])
              : prefilteredHandler([a, b])
    }) as G

export type AllOf = FilterGenerator<
    <F1 extends FilterBase, F2 extends FilterBase>(
        f1: F1,
        f2: F2,
    ) => Filter<MergeFilterInfo<FilterInfoOf<F1>, FilterInfoOf<F2>>>
>

const allOfKeyGenerator = ([a, b]: Parameters<AllOf>) =>
    `kaoscord.allOf(${a.key},${b.key})`

const allOfScopesGenerator = ([a, b]: Parameters<AllOf>) => a.scopes | b.scopes

const directAllOf = createFilterGenerator(
    ([a, b], id, exports, initialized) =>
        a(id, exports, initialized) && b(id, exports, initialized),
    allOfKeyGenerator,
    allOfScopesGenerator,
) as AllOf

const prefilteredAllOf = createFilterGenerator(
    ([filter, prefilter], id, exports, initialized) => {
        if (initialized)
            return filter(id, exports, true) && prefilter(id, exports, true)

        return prefilter(id, undefined, false)
    },
    allOfKeyGenerator,
    allOfScopesGenerator,
) as AllOf

export const allOf = Object.assign(
    compositeHandler(directAllOf, prefilteredAllOf),
    {
        keyFor: compositeArrayHandler(
            directAllOf.keyFor,
            prefilteredAllOf.keyFor,
        ),
        defaultScopesFor: compositeArrayHandler(
            directAllOf.defaultScopesFor,
            prefilteredAllOf.defaultScopesFor,
        ),
    },
) satisfies AllOf

export type AnyOf = FilterGenerator<
    <F1 extends FilterBase, F2 extends FilterBase>(
        f1: F1,
        f2: F2,
    ) => Filter<UnionFilterInfo<FilterInfoOf<F1>, FilterInfoOf<F2>>>
>

const anyOfKeyGenerator = ([a, b]: Parameters<AnyOf>) =>
    `kaoscord.anyOf(${a.key},${b.key})`

const anyOfScopesGenerator = ([a, b]: Parameters<AnyOf>) => a.scopes | b.scopes

const directAnyOf = createFilterGenerator(
    ([a, b], id, exports, initialized) =>
        a(id, exports, initialized) || b(id, exports, initialized),
    anyOfKeyGenerator,
    anyOfScopesGenerator,
) as AnyOf

const prefilteredAnyOf = createFilterGenerator(
    ([filter, prefilter], id, exports, initialized) => {
        if (initialized)
            return filter(id, exports, true) || prefilter(id, exports, true)
        return prefilter(id, undefined, false)
    },
    anyOfKeyGenerator,
    anyOfScopesGenerator,
) as AnyOf

export const anyOf = Object.assign(
    compositeHandler<AnyOf>(directAnyOf, prefilteredAnyOf),
    {
        keyFor: compositeArrayHandler(
            directAnyOf.keyFor,
            prefilteredAnyOf.keyFor,
        ),
        defaultScopesFor: compositeArrayHandler(
            directAnyOf.defaultScopesFor,
            prefilteredAnyOf.defaultScopesFor,
        ),
    },
) satisfies AnyOf

export type NamespaceOnly = FilterGenerator<
    <F extends FilterBase>(filter: F) => Filter<FilterInfoOf<F>>
>

const namespaceOnlyGenerator = createFilterGenerator<Parameters<NamespaceOnly>>(
    ([filter], id, exports, initialized) => {
        if (!initialized) return filter(id, undefined, false)
        return (
            exports === getInitializedModuleExports(id) &&
            filter(id, exports, true)
        )
    },
    ([filter]) => `kaoscord.namespaceOnly(${filter.key})`,
    ([filter]) => filter.scopes,
) as NamespaceOnly

export const namespaceOnly = Object.assign(
    (filter => {
        const namespaceFilter = namespaceOnlyGenerator(filter)
        ;(namespaceFilter as MaybeNamespaceOnly)[NamespaceOnlyMark] = true
        return namespaceFilter
    }) as NamespaceOnly,
    {
        keyFor: namespaceOnlyGenerator.keyFor,
        defaultScopesFor: namespaceOnlyGenerator.defaultScopesFor,
    },
) satisfies NamespaceOnly

export type WithDefaultExport = FilterGenerator<{
    <F extends FilterBase>(
        filter: F,
    ): Filter<{
        Result: { default: FilterInfoOf<F>['Result'] }
        Scopes: FilterInfoOf<F>['Scopes']
    }>
    <Namespace extends object, F extends FilterBase = FilterBase>(
        filter: F,
    ): Filter<{ Result: Namespace; Scopes: FilterInfoOf<F>['Scopes'] }>
}>

const withDefaultExportGenerator = createFilterGenerator<
    Parameters<WithDefaultExport>
>(
    ([filter], id, exports, initialized) => {
        if (!initialized) return filter(id, undefined, false)
        if (exports !== getInitializedModuleExports(id)) return false

        const type = typeof exports
        if (type !== 'function' && (type !== 'object' || exports === null))
            return false

        return 'default' in exports && filter(id, exports.default, true)
    },
    ([filter]) => `kaoscord.default(${filter.key})`,
    ([filter]) => filter.scopes,
) as WithDefaultExport

export const withDefaultExport = Object.assign(
    ((filter: FilterBase) => {
        const namespaceFilter = withDefaultExportGenerator(filter)
        ;(namespaceFilter as MaybeNamespaceOnly)[NamespaceOnlyMark] = true
        return namespaceFilter
    }) as WithDefaultExport,
    {
        keyFor: withDefaultExportGenerator.keyFor,
        defaultScopesFor: withDefaultExportGenerator.defaultScopesFor,
    },
) satisfies WithDefaultExport
