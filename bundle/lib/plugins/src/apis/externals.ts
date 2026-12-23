import defer * as Browserify from '@kaoscord/externals/browserify'
import defer * as Gorhom from '@kaoscord/externals/gorhom'
import defer * as ReactNativeClipboard from '@kaoscord/externals/react-native-clipboard'
import defer * as ReactNativeCommunity from '@kaoscord/externals/react-native-community'
import defer * as ReactNativeSafeAreaContext from '@kaoscord/externals/react-native-safe-area-context'
import defer * as ReactNavigation from '@kaoscord/externals/react-navigation'
import defer * as Shopify from '@kaoscord/externals/shopify'
import defer * as Zustand from '@kaoscord/externals/zustand'
import { defineLazyProperties } from '@kaoscord/utils/object'

export interface PluginApiExternals {
    Browserify: typeof import('@kaoscord/externals/browserify')
    Gorhom: typeof import('@kaoscord/externals/gorhom')
    ReactNativeClipboard: typeof import('@kaoscord/externals/react-native-clipboard')
    ReactNativeCommunity: typeof import('@kaoscord/externals/react-native-community')
    ReactNativeSafeAreaContext: typeof import('@kaoscord/externals/react-native-safe-area-context')
    ReactNavigation: typeof import('@kaoscord/externals/react-navigation')
    Shopify: typeof import('@kaoscord/externals/shopify')
    Zustand: typeof import('@kaoscord/externals/zustand')
}

export const externals: PluginApiExternals = defineLazyProperties(
    {} as PluginApiExternals,
    {
        Browserify: () => {
            return Browserify
        },
        Gorhom: () => {
            return Gorhom
        },
        ReactNativeClipboard: () => {
            return ReactNativeClipboard
        },
        ReactNativeCommunity: () => {
            return ReactNativeCommunity
        },
        ReactNativeSafeAreaContext: () => {
            return ReactNativeSafeAreaContext
        },
        ReactNavigation: () => {
            return ReactNavigation
        },
        Shopify: () => {
            return Shopify
        },
        Zustand: () => {
            return Zustand
        },
    },
)
