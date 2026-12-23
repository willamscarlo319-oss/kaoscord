import type { RouteNames } from './constants'

declare module '@kaoscord/externals/react-navigation' {
    interface ReactNavigationParamList extends KaosCordSettingsParamList {}
}

type KaosCordSettingsParamList = {
    [K in (typeof RouteNames)[keyof typeof RouteNames]]: object
}
