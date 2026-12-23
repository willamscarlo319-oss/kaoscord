import { onModuleInitialized } from '@kaoscord/modules/metro/subscriptions'
import { isModuleInitialized } from '@kaoscord/modules/metro/utils'
import { asap } from '@kaoscord/utils/callback'
import { migrateSkipDefaultOption } from './_compat'
import { FilterScopes } from './filters'
import { lookupModule, lookupModules } from './lookup'
import { waitForModules } from './wait'
import type { Metro } from '../types'
import type { Filter, FilterResult } from './filters'
import type { LookupModulesOptions } from './lookup'
import type { WaitForModulesOptions, WaitForModulesResult } from './wait'

export type GetModulesOptions<ReturnNamespace extends boolean = boolean> =
    WaitForModulesOptions<ReturnNamespace> &
        LookupModulesOptions<ReturnNamespace, true> & {
            max?: number
        }

export type GetModulesResult<
    F extends Filter,
    O extends GetModulesOptions,
> = WaitForModulesResult<F, O>

export type GetModulesCallback<T> = (exports: T, id: Metro.ModuleID) => any

export type GetModulesUnsubscribeFunction = () => void

export function getModules<F extends Filter>(
    filter: F,
    callback: GetModulesCallback<FilterResult<F>>,
): GetModulesUnsubscribeFunction

export function getModules<F extends Filter, const O extends GetModulesOptions>(
    filter: F,
    callback: GetModulesCallback<GetModulesResult<F, O>>,
    options: O,
): GetModulesUnsubscribeFunction

export function getModules(
    filter: Filter,
    callback: GetModulesCallback<any>,
    options?: GetModulesOptions,
) {
    let max = options?.max ?? Number.POSITIVE_INFINITY

    filter = migrateSkipDefaultOption(filter, options)

    const lookupFilter = filter.scope(FilterScopes.Initialized)

    let canceled = false

    function handleModule(
        exports: Metro.ModuleExports | undefined,
        id: Metro.ModuleID,
    ) {
        if (isModuleInitialized(id)) {
            asap(() => {
                if (canceled) return
                callback(exports, id)
            })
        } else {
            onModuleInitialized(id, (_, exports) => {
                if (canceled) return
                callback(exports, id)
            })
        }
    }

    const cancel = () => {
        canceled = true
        unsub?.()
    }

    if (max === 1) {
        const [exports, id] = lookupModule(lookupFilter, options!)
        if (id !== undefined) {
            handleModule(exports, id)
            return cancel
        }
    } else
        for (const [exports, id] of lookupModules(lookupFilter, options!)) {
            handleModule(exports, id)
            if (!--max) return cancel
        }

    var unsub = waitForModules(
        filter,
        (exports, id) => {
            if (canceled) {
                unsub()
                return
            }

            if (!--max) unsub()
            callback(exports, id)
        },
        options!,
    )

    return cancel
}
