import { lookupModule } from '@kaoscord/modules/finders'
import { withName } from '@kaoscord/modules/finders/filters'
import type { DiscordModules } from '@kaoscord/discord/types'
import type { Metro } from '@kaoscord/modules/types'

export const [Logger, LoggerModuleId] = lookupModule(
    withName<typeof DiscordModules.Logger>('Logger'),
) as [typeof DiscordModules.Logger, Metro.ModuleID]
