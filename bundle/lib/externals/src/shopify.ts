import { lookupModule } from '@kaoscord/modules/finders'
import { withDependencies, withProps } from '@kaoscord/modules/finders/filters'
import { ReactNativeModuleId } from '@kaoscord/react'
import { proxify } from '@kaoscord/utils/proxy'

const { partial, relative } = withDependencies

export let FlashList: typeof import('@shopify/flash-list') = proxify(
    () => {
        const [module] = lookupModule(
            withProps<typeof FlashList>('FlashList')
                .and(
                    withDependencies(
                        partial([
                            relative.withDependencies([ReactNativeModuleId], 1),
                            relative(2),
                            relative.withDependencies([relative(1)], 3),
                        ]),
                    ),
                )
                .keyAs('kaoscord.externals.Shopify.FlashList'),
        )

        if (module) return (FlashList = module)
    },
    {
        hint: {},
    },
)!
