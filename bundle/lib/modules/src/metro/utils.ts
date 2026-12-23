import { mDeps, mList } from './patches'
import { Initialized } from './runtime'
import type { Metro } from '../types'

export function getModuleDependencies(
    id: Metro.ModuleID,
): Metro.DependencyMap | undefined {
    return mDeps.get(id)
}

export function isModuleInitialized(id: Metro.ModuleID): number | undefined {
    // biome-ignore lint/suspicious/noNonNullAssertedOptionalChain: Hot path, undefined & <n> === 0
    return mList.get(id)?.flags! & Initialized
}

export function getInitializedModuleExports(
    id: Metro.ModuleID,
): Metro.ModuleExports | undefined {
    return mList.get(id)?.module?.exports
}

const CATCH_ALL_TEST = Symbol()

export function isModuleExportBad(
    exp: Metro.ModuleExports[PropertyKey],
): boolean {
    return (
        exp == null ||
        (typeof exp === 'object' &&
            (exp[CATCH_ALL_TEST] !== undefined || CATCH_ALL_TEST in exp))
    )
}
