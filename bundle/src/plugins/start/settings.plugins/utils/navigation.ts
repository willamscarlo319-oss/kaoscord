export interface NavigationLike {
    isReady(): boolean
    navigate(name: string, params?: object): void
    getRootState?(): { index?: number; routes?: { name: string }[] } | undefined
    addListener(event: 'ready', listener: () => void): unknown
}

const SettingsRoute = 'settings'

function currentRoot(navigation: NavigationLike) {
    const state = navigation.getRootState?.()
    const routes = state?.routes ?? []
    return routes[state?.index ?? routes.length - 1]?.name
}

export const isInSettings = (navigation: NavigationLike) =>
    currentRoot(navigation) === SettingsRoute

export function openSettingsRoute(navigation: NavigationLike, route: string) {
    const go = () => {
        if (currentRoot(navigation) === SettingsRoute)
            navigation.navigate(route)
        else navigation.navigate(SettingsRoute, { screen: route })
    }

    if (navigation.isReady()) return go()

    let done = false
    const unsubscribe = navigation.addListener('ready', () => {
        if (done) return
        done = true
        if (typeof unsubscribe === 'function') unsubscribe()
        go()
    })
}
