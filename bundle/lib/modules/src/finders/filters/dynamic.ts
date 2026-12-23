import { getCurrentStack } from '@kaoscord/utils/error'
import { getModuleDependencies } from '../../metro/utils'
import { FilterScopes } from './constants'
import { createFilterGenerator } from './utils'
import type { Metro } from '../../types'
import type { Filter, FilterGenerator } from './utils'

export interface ComparableDependencyMap
    extends Array<
        Metro.ModuleID | number | null | undefined | ComparableDependencyMap
    > {
    p?: boolean
    r?: number
    s?: number
    n?: number
    x?: number
    u?: boolean
    o?: boolean
}

const withDependencies_ = createFilterGenerator<Parameters<WithDependencies>>(
    ([deps], id) => depCompare(getModuleDependencies(id)!, deps, id, id),
    deps => `kaoscord.deps(${depGenFilterKey(deps)})`,
    FilterScopes.Uninitialized | FilterScopes.Initialized,
) as WithDependencies

export const withDependencies = Object.assign(
    (deps: ComparableDependencyMap) => {
        if (__DEV__) DEBUG_validateWithDependenciesFilter(deps)

        return withDependencies_(deps)
    },
    withDependencies_,
) as WithDependencies

withDependencies.partial = partial
withDependencies.relative = relative
withDependencies.skip = skip
withDependencies.last = last
withDependencies.atLeast = atLeast
withDependencies.atMost = atMost
withDependencies.unordered = unordered
withDependencies.ordered = ordered

type WithDependencies = FilterGenerator<
    <T>(deps: ComparableDependencyMap) => Filter<{
        Result: T
        Scopes: [
            typeof FilterScopes.Uninitialized,
            typeof FilterScopes.Initialized,
        ]
    }>
> & {
    partial: typeof partial
    relative: typeof relative
    skip: typeof skip
    last: typeof last
    atLeast: typeof atLeast
    atMost: typeof atMost
    unordered: typeof unordered
    ordered: typeof ordered
}

function partial(deps: ComparableDependencyMap) {
    deps.p = true
    return deps
}

function skip(amount: number, deps: ComparableDependencyMap = []) {
    deps.s = amount
    return deps
}

function last(deps: ComparableDependencyMap = []) {
    deps.s = Infinity
    return deps
}

function atLeast(count: number, deps: ComparableDependencyMap = []) {
    deps.n = count
    deps.p = true
    return deps
}

function atMost(count: number, deps: ComparableDependencyMap = []) {
    deps.x = count
    deps.p = true
    return deps
}

function ordered(deps: ComparableDependencyMap) {
    deps.o = true
    return deps
}

function unordered(deps: ComparableDependencyMap) {
    if (__DEV__)
        for (let i = 0; i < deps.length; i++)
            if (deps[i] == null) DEBUG_warnBadUnorderedDependency(deps, i)

    deps.u = true
    return deps
}

const RelativeSignBit = 1 << 30
const RelativeBit = 1 << 29
const RelativeRootBit = 1 << 28
const RelativeRangeBit = 1 << 27
const RelativeSpanShift = 20
const RelativeSpanMask = 0x7f
const RelativeMagnitudeMask = (1 << RelativeSpanShift) - 1

function relative(magnitude: Metro.ModuleID, root?: boolean) {
    if (__DEV__ && Math.abs(magnitude) > RelativeMagnitudeMask)
        DEBUG_warnBadRelativeRange(
            `relative(${magnitude}) overflows, magnitudes are capped at ${RelativeMagnitudeMask}`,
        )

    magnitude =
        (magnitude < 0 ? -magnitude | RelativeSignBit : magnitude) | RelativeBit
    if (root) magnitude |= RelativeRootBit
    return magnitude
}

relative.within = (
    min: Metro.ModuleID,
    max: Metro.ModuleID,
    root?: boolean,
) => {
    const negative = min < 0 || max < 0

    if (__DEV__) {
        if (min < 0 !== max < 0)
            DEBUG_warnBadRelativeRange(
                `relative.within(${min}, ${max}) mixes signs, it can never match`,
            )
        else if (Math.abs(max) < Math.abs(min))
            DEBUG_warnBadRelativeRange(
                `relative.within(${min}, ${max}) is inverted, ${max} is closer to zero than ${min}`,
            )
    }

    const lo = Math.min(Math.abs(min), Math.abs(max))
    const span = Math.max(Math.abs(min), Math.abs(max)) - lo

    if (__DEV__) {
        if (lo > RelativeMagnitudeMask)
            DEBUG_warnBadRelativeRange(
                `relative.within(${min}, ${max}) overflows, magnitudes are capped at ${RelativeMagnitudeMask}`,
            )
        if (span > RelativeSpanMask)
            DEBUG_warnBadRelativeRange(
                `relative.within(${min}, ${max}) overflows, spans are capped at ${RelativeSpanMask}`,
            )
    }

    let dep = lo | (span << RelativeSpanShift) | RelativeBit | RelativeRangeBit
    if (negative) dep |= RelativeSignBit
    if (root) dep |= RelativeRootBit
    return dep
}

relative.withDependencies = (
    deps: ComparableDependencyMap,
    magnitude: Metro.ModuleID,
    root?: boolean,
) => {
    deps.r = relative(magnitude, root)
    return deps
}

function DEBUG_warnBadWithDependenciesFilter(
    deps: ComparableDependencyMap,
    index: number,
) {
    nativeLoggingHook(
        `\u001b[33mBad withDependencies filter, undefined ID at index ${index} (if intentional, set to null): [${depGenFilterKey(deps)}]\n${getCurrentStack()}\u001b[0m`,
        2,
    )
}

function DEBUG_warnBadUnorderedDependency(
    deps: ComparableDependencyMap,
    index: number,
) {
    nativeLoggingHook(
        `\u001b[33mBad withDependencies.unordered set, dynamic ID at index ${index} matches anything: [${depGenFilterKey(deps)}]\n${getCurrentStack()}\u001b[0m`,
        2,
    )
}

function DEBUG_warnBadRelativeRange(reason: string) {
    nativeLoggingHook(
        `\u001b[33mBad withDependencies filter, ${reason}\n${getCurrentStack()}\u001b[0m`,
        2,
    )
}

function DEBUG_warnBadDependencyModifiers(
    deps: ComparableDependencyMap,
    reason: string,
) {
    nativeLoggingHook(
        `\u001b[33mBad withDependencies filter, ${reason}: [${depGenFilterKey(deps)}]\n${getCurrentStack()}\u001b[0m`,
        2,
    )
}

function DEBUG_validateWithDependenciesFilter(deps: ComparableDependencyMap) {
    const { n: min, x: max, s: skip } = deps

    if (deps.o) {
        if (deps.u)
            DEBUG_warnBadDependencyModifiers(
                deps,
                'ordered() and unordered() contradict, unordered() wins',
            )
        if (skip !== undefined)
            DEBUG_warnBadDependencyModifiers(
                deps,
                `ordered() ignores ${skip === Infinity ? 'last()' : `skip(${skip})`}, ordered sets have no window`,
            )
    }

    if (deps.p && skip === Infinity)
        DEBUG_warnBadDependencyModifiers(
            deps,
            'partial() does nothing alongside last(), the set is already anchored to the end',
        )

    const floor = deps.u
        ? 0
        : deps.o
          ? deps.length
          : (skip === undefined || skip === Infinity ? 0 : skip) + deps.length

    if (max !== undefined && max < floor)
        DEBUG_warnBadDependencyModifiers(
            deps,
            `atMost(${max}) can never match, the set requires at least ${floor} dependencies`,
        )
    else if (min !== undefined && max !== undefined && min > max)
        DEBUG_warnBadDependencyModifiers(
            deps,
            `atLeast(${min}) can never match, atMost(${max}) is lower`,
        )
    else if (min !== undefined && min <= floor)
        DEBUG_warnBadDependencyModifiers(
            deps,
            `atLeast(${min}) does nothing, the set already requires at least ${floor} dependencies`,
        )

    for (let i = 0; i < deps.length; i++) {
        const dep = deps[i]

        if (dep === undefined) DEBUG_warnBadWithDependenciesFilter(deps, i)
        else if (typeof dep === 'object' && dep !== null)
            DEBUG_validateWithDependenciesFilter(dep)
    }
}

function depCompare(
    a: Metro.ModuleID[],
    b: ComparableDependencyMap,
    root: Metro.ModuleID,
    parent: Metro.ModuleID,
): boolean {
    const lenA = a.length
    const lenB = b.length

    const min = b.n
    if (min !== undefined && lenA < min) return false

    const max = b.x
    if (max !== undefined && lenA > max) return false

    if (b.u) return depUnorderedCompare(a, b, root, parent)
    if (b.o) return depOrderedCompare(a, b, root, parent)

    let start = 0
    const skip = b.s

    if (skip === undefined) {
        if (b.p ? lenA < lenB : lenA !== lenB) return false
    } else if (skip === Infinity) {
        start = lenA - lenB
        if (start < 0) return false
    } else {
        start = skip
        if (b.p ? lenA < start + lenB : lenA !== start + lenB) return false
    }

    for (let i = 0; i < lenB; i++) {
        const compare = b[i]

        if (__DEV__ && compare === undefined)
            DEBUG_warnBadWithDependenciesFilter(b, i)

        if (compare == null) continue

        const id = a[start + i]

        if (id === null) return false

        if (!depMatches(compare, id, root, parent)) return false
    }

    return true
}

function depOrderedCompare(
    a: Metro.ModuleID[],
    b: ComparableDependencyMap,
    root: Metro.ModuleID,
    parent: Metro.ModuleID,
): boolean {
    const lenA = a.length
    const lenB = b.length

    let cursor = 0

    for (let i = 0; i < lenB; i++) {
        const compare = b[i]

        if (__DEV__ && compare === undefined)
            DEBUG_warnBadWithDependenciesFilter(b, i)

        if (compare == null) {
            if (cursor >= lenA) return false
            cursor++
            continue
        }

        let found = false

        while (cursor < lenA) {
            const id = a[cursor++]
            if (id !== null && depMatches(compare, id, root, parent)) {
                found = true
                break
            }
        }

        if (!found) return false
    }

    return true
}

function depUnorderedCompare(
    a: Metro.ModuleID[],
    b: ComparableDependencyMap,
    root: Metro.ModuleID,
    parent: Metro.ModuleID,
): boolean {
    const lenA = a.length

    for (let i = 0; i < b.length; i++) {
        const compare = b[i]

        if (compare == null) continue

        let found = false

        for (let j = 0; j < lenA; j++) {
            const id = a[j]
            if (id !== null && depMatches(compare, id, root, parent)) {
                found = true
                break
            }
        }

        if (!found) return false
    }

    return true
}

function depMatches(
    compare: NonNullable<ComparableDependencyMap[number]>,
    id: Metro.ModuleID,
    root: Metro.ModuleID,
    parent: Metro.ModuleID,
): boolean {
    if (typeof compare === 'object') {
        if (compare.r && !depShallowCompare(compare.r, id, root, parent))
            return false

        return depCompare(getModuleDependencies(id)!, compare, root, id)
    }

    return depShallowCompare(compare, id, root, parent)
}

function depShallowCompare(
    compare: number,
    id: Metro.ModuleID,
    root: Metro.ModuleID,
    parent: Metro.ModuleID,
) {
    if (compare & RelativeBit) {
        const base = compare & RelativeRootBit ? root : parent
        const magnitude = depGetRelMagnitude(compare)

        if (compare & RelativeRangeBit) {
            const from = base + magnitude
            const to = from + (magnitude < 0 ? -1 : 1) * depGetRelSpan(compare)

            return magnitude < 0
                ? id <= from && id >= to
                : id >= from && id <= to
        }

        compare = base + magnitude
    }

    return compare === id
}

function depGetRelMagnitude(dep: number) {
    const sign = dep & RelativeSignBit
    dep = dep & RelativeMagnitudeMask
    if (sign) dep = -dep
    return dep
}

function depGetRelSpan(dep: number) {
    return (dep >> RelativeSpanShift) & RelativeSpanMask
}

function depGenFilterKey(deps: ComparableDependencyMap): string {
    let key = ''

    for (let i = 0; i < deps.length; i++) {
        const dep = deps[i]

        if (dep == null) {
            key += ','
            continue
        }

        switch (typeof dep) {
            case 'function': {
                const filter = dep as any
                key += `${filter.key},`
                break
            }
            case 'object': {
                const nested = dep as ComparableDependencyMap
                key += `${depGenModifierKey(nested)}[${depGenFilterKey(nested)}],`
                break
            }
            default: {
                const numDep = dep as number
                if (numDep & RelativeBit)
                    key += `${depGenRelativeKeyPart(numDep)},`
                else key += `${numDep},`
                break
            }
        }
    }

    return key.substring(0, key.length - 1)
}

function depGenModifierKey(deps: ComparableDependencyMap): string {
    let key = ''

    if (deps.u) key += 'u'
    if (deps.o) key += 'o'
    if (deps.p) key += 'p'
    if (deps.n !== undefined) key += `>${deps.n}`
    if (deps.x !== undefined) key += `<${deps.x}`
    if (deps.s !== undefined) key += `s${deps.s === Infinity ? '*' : deps.s}`
    if (deps.r) key += `${depGenRelativeKeyPart(deps.r)}:`

    return key
}

function depGenRelativeKeyPart(dep: number) {
    const magnitude = depGetRelMagnitude(dep)
    const prefix = dep & RelativeRootBit ? '~' : '^'

    if (dep & RelativeRangeBit) {
        const span = depGetRelSpan(dep)
        return `${prefix}${magnitude}..${magnitude < 0 ? magnitude - span : magnitude + span}`
    }

    return `${prefix}${magnitude}`
}
