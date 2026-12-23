import { namespaceOnly } from './filters'
import type { RunFilterOptions } from './_internal'
import type { Filter } from './filters'

export function migrateSkipDefaultOption<F extends Filter>(
    filter: F,
    options?: RunFilterOptions,
): F {
    if (options?.skipDefault) return namespaceOnly(filter) as unknown as F
    return filter
}
