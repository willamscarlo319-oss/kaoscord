export interface HiddenApi {
    assets: HiddenApiAssets
    components: typeof import('../../components/src/_internal')
    discord: HiddenApiDiscord
    helpers: typeof import('./helpers')
    modules: HiddenApiModules
    patcher: typeof import('../../patcher/src/_internal')
    plugins: HiddenApiPlugins
    react: HiddenApiReact
}

export interface HiddenApiPlugins {
    apis: typeof import('../../plugins/src/apis/index')
    decorators: typeof import('../../plugins/src/_internal/decorators')
    dependencyGraph: typeof import('../../plugins/src/_internal/dependency-graph')
    externalPlugins: typeof import('../../plugins/src/_internal/external-plugins')
    internal: typeof import('../../plugins/src/_internal/index')
    repositories: typeof import('../../plugins/src/_internal/repositories')
}

export interface HiddenApiModules {
    caches: typeof import('../../modules/src/caches')
    finders: typeof import('../../modules/src/finders/_internal')
    metro: HiddenApiModulesMetro
    native: typeof import('../../modules/src/native/_internal')
}

export interface HiddenApiModulesMetro {
    patches: typeof import('../../modules/src/metro/patches')
    runtime: typeof import('../../modules/src/metro/runtime')
    subscriptions: typeof import('../../modules/src/metro/subscriptions/_internal')
}

export interface HiddenApiDiscord {
    flux: typeof import('../../discord/src/patches/flux')
    importTracker: typeof import('../../discord/src/patches/import-tracker')
    settings: typeof import('../../discord/src/modules/settings/_internal')
}

export interface HiddenApiReact {
    jsxRuntime: typeof import('../../react/src/jsx-runtime/_internal')
    native: typeof import('../../react/src/native/_internal')
}

export interface HiddenApiAssets {
    caches: typeof import('../../assets/src/caches')
    internal: typeof import('../../assets/src/_internal')
}

declare module '@kaoscord/plugins/types' {
    interface UnscopedPreInitPluginApi {
        hidden?: HiddenApi
    }
}
