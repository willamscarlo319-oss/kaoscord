import { lookupModule } from '@kaoscord/modules/finders'
import { withProps } from '@kaoscord/modules/finders/filters'
import type { Metro } from '@kaoscord/modules/types'

export const [Tokens, TokensModuleId] = lookupModule(withProps('RawColor')) as [
    any,
    Metro.ModuleID,
]
