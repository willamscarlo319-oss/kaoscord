import { lookupModule } from '@kaoscord/modules/finders'
import { withDependencies, withName } from '@kaoscord/modules/finders/filters'
import { proxify } from '@kaoscord/utils/proxy'
import { ImportTrackerModuleId } from '../patches/import-tracker'
import type { DiscordModules } from '../types'

export let TypedEventEmitter: typeof DiscordModules.Utils.TypedEventEmitter =
    proxify(() => {
        const [module] = lookupModule(
            withName<typeof DiscordModules.Utils.TypedEventEmitter>(
                'TypedEventEmitter',
            )
                .and(withDependencies([[], ImportTrackerModuleId]))
                .keyAs('kaoscord.discord.common.utils.TypedEventEmitter'),
        )

        if (module) return (TypedEventEmitter = module)
    })!
