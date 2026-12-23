import { lookupModule } from '@kaoscord/modules/finders'
import { withDependencies, withProps } from '@kaoscord/modules/finders/filters'
import {
    ReactJSXRuntimeModuleId,
    ReactModuleId,
    ReactNativeModuleId,
} from '@kaoscord/react'
import { proxify } from '@kaoscord/utils/proxy'

const { relative, partial } = withDependencies

const withSafeAreaContextModule = () =>
    withDependencies(
        partial([
            relative.withDependencies(
                [
                    null,
                    ReactModuleId,
                    ReactNativeModuleId,
                    ReactJSXRuntimeModuleId,
                    relative.withDependencies([relative(1)], 1),
                ],
                1,
            ),
        ]),
    )

export let ReactNativeSafeAreaContext: typeof import('react-native-safe-area-context') =
    proxify(
        () => {
            const [module] = lookupModule(
                withProps<typeof ReactNativeSafeAreaContext>('SafeAreaProvider')
                    .and(withSafeAreaContextModule())
                    .keyAs(
                        'kaoscord.externals.ReactNativeSafeAreaContext.ReactNativeSafeAreaContext',
                    ),
            )

            if (module) {
                return (ReactNativeSafeAreaContext = module)
            }
        },
        {
            hint: {},
        },
    )!
