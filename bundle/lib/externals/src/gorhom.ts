import { lookupModule } from '@kaoscord/modules/finders'
import { withDependencies, withProps } from '@kaoscord/modules/finders/filters'
import { proxify } from '@kaoscord/utils/proxy'

const { partial, relative } = withDependencies

export let BottomSheet: typeof import('@gorhom/bottom-sheet') = proxify(
    () => {
        const [module] = lookupModule(
            withProps<typeof BottomSheet>(
                'BottomSheetModal',
                'BottomSheetScrollView',
            )
                .and(withDependencies(partial([relative(1), relative(2)])))
                .keyAs('kaoscord.externals.Gorhom.BottomSheet'),
        )

        if (module) return (BottomSheet = module)
    },
    {
        hint: {},
    },
)!
