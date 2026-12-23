import { sRefresher, sSections } from '@kaoscord/discord/_/modules/settings'
import { onSettingsModulesLoaded } from '@kaoscord/discord/modules/settings'
import defer * as Renderer from '@kaoscord/discord/modules/settings/renderer'
import { waitForModuleWithImportedPath } from '@kaoscord/discord/utils/modules/finders'
import { lookupModule } from '@kaoscord/modules/finders'
import {
    namespaceOnly,
    withDependencies,
    withProps,
    withSingleProp,
} from '@kaoscord/modules/finders/filters'
import { instead } from '@kaoscord/patcher'
import { registerInternalPlugin } from '@kaoscord/plugins/_'
import { React, ReactModuleId } from '@kaoscord/react'
import { asap, noop } from '@kaoscord/utils/callback'
import { getCurrentStack } from '@kaoscord/utils/error'
import { lazyModule } from '@kaoscord/utils/modules/lazy'
import { useReRender } from '@kaoscord/utils/react'
import { cloneElement, useEffect } from 'react'
import manifest from './manifest.json'
import { cleanSections } from './sections'
import type { SettingsSection } from '@kaoscord/discord/modules/settings'
import type { AnyFunction, KeyWithType } from '@kaoscord/utils/types'
import type {
    FC,
    MemoExoticComponent,
    ReactElement,
    ReactNode,
    useMemo,
} from 'react'

interface MemoComponentModule {
    default: MemoExoticComponent<FC<any>>
}

interface UseSettingSearchResultsModule {
    useSettingSearchResults: AnyFunction
}

interface SettingsOverviewScreenModule {
    default: FC
}

interface OverviewSettingsNode {
    sections?: SettingsSection[]
}

type UseMemoHook = (args: any[], useMemo_: typeof useMemo) => any

interface ReactCompilerRuntime {
    c(size: number): unknown[]
}

type UseMemoCacheHook = (
    args: [size: number],
    c: ReactCompilerRuntime['c'],
) => unknown[]

type RefreshIdKey = KeyWithType<typeof sRefresher, number>
type RefreshCallbackKey = KeyWithType<typeof sRefresher, () => void>

let DEBUG_patchedNavigator = false

let SettingHookHarness: MemoComponentModule['default'] | undefined

const pluginSettings = registerInternalPlugin(manifest, {
    start() {
        onSettingsModulesLoaded(() => {
            // @as-require
            import('./register')

            patchSearchableSettingsList()

            asap(DEBUG_warnUnpatchedModules)
        })

        waitForModuleWithImportedPath<MemoComponentModule>(
            'modules/settings/native/renderer/SettingHookHarness.tsx',
            exports => {
                SettingHookHarness = exports.default
            },
        )

        waitForModuleWithImportedPath<MemoComponentModule>(
            'modules/user_settings/core/native/SettingsNavigator.tsx',
            patchSettingsNavigator,
        )

        waitForModuleWithImportedPath(
            'modules/user_settings/overview/native/SettingsOverviewScreen.tsx',
            patchSettingsOverviewScreen,
        )

        lazyModule(
            namespaceOnly(
                withProps<UseSettingSearchResultsModule>(
                    'useSettingSearchResults',
                ),
            ),
        ).use(patchUseSettingSearchResults)
    },
})

export default pluginSettings

function patchSettingsNavigator(exports: MemoComponentModule) {
    const shouldRefresh = createRefreshTracker('navigator')

    instead(exports.default, 'type', (args, orig) => {
        useRefresherCallback('callNavigator')

        const refresh = shouldRefresh()
        const el = applyWithMemoRefresh(orig, args, refresh)

        return refresh ? remountHookHarness(el) : el
    })

    DEBUG_patchedNavigator = true
}

function remountHookHarness(el: ReactElement<{ children?: ReactNode[] }>) {
    const children = el.props.children

    if (Array.isArray(children)) {
        const index = children.findIndex(
            child =>
                (child as ReactElement | undefined)?.type ===
                SettingHookHarness,
        )

        if (index !== -1) {
            const newChildren = [...children]
            newChildren[index] = cloneElement(children[index] as ReactElement, {
                key: `kaoscord.${sRefresher.navigator}`,
            })

            return cloneElement(el, { children: newChildren })
        }
    }

    DEBUG_warn('SettingHookHarness was not rendered')

    return el
}

function patchSettingsOverviewScreen(exports: SettingsOverviewScreenModule) {
    const shouldRefresh = createRefreshTracker('overviewScreen')

    let lastNode: OverviewSettingsNode | undefined
    let patchedNode: OverviewSettingsNode | undefined

    instead(exports, 'default', (args, orig) => {
        useRefresherCallback('callOverviewScreen')

        const el = Reflect.apply(orig, undefined, args) as ReactElement<
            Record<string, unknown>
        > | null

        const entry = el && findOverviewSettingsNode(el.props)
        if (!entry) {
            DEBUG_warnOnce('SettingsOverviewScreen did not render sections')
            return el
        }

        const [prop, node] = entry

        if (shouldRefresh() || lastNode !== node) {
            const sections = cleanSections(node.sections)

            for (const section of Object.values(sSections))
                if (section.index) sections.splice(section.index, 0, section)
                else sections.unshift(section)

            lastNode = node
            patchedNode = { ...node, sections }
        }

        return cloneElement(el, { [prop]: patchedNode })
    })
}

function findOverviewSettingsNode(
    props: Record<string, unknown>,
): [prop: string, node: Required<OverviewSettingsNode>] | undefined {
    for (const prop in props) {
        const value = props[prop] as OverviewSettingsNode | null | undefined
        if (Array.isArray(value?.sections))
            return [prop, value as Required<OverviewSettingsNode>]
    }
}

function patchSearchableSettingsList() {
    const shouldRefresh = createRefreshTracker('navigator')

    instead(
        Renderer.SettingListRenderer.SearchableSettingsList,
        'type',
        (args, orig) => {
            useRefresherCallback('callSearchableSettingsList')
            return applyWithMemoRefresh(orig, args, shouldRefresh())
        },
    )
}

function patchUseSettingSearchResults(exports: UseSettingSearchResultsModule) {
    const shouldRefresh = createRefreshTracker('navigator')

    instead(exports, 'useSettingSearchResults', (args, orig) =>
        applyWithMemoRefresh(orig, args, shouldRefresh()),
    )
}

function createRefreshTracker(key: RefreshIdKey) {
    let lastId = sRefresher[key]

    return () => {
        const id = sRefresher[key]
        if (id === lastId) return false

        lastId = id
        return true
    }
}

function useRefresherCallback(key: RefreshCallbackKey) {
    const reRender = useReRender()

    useEffect(() => {
        sRefresher[key] = reRender

        return () => {
            sRefresher[key] = noop
        }
    }, [key, reRender])
}

const refreshMemo: UseMemoHook = (args, useMemo) => {
    args[1] = undefined
    return Reflect.apply(useMemo, undefined, args)
}

const MemoCacheSentinel = Symbol.for('react.memo_cache_sentinel')

const refreshMemoCache: UseMemoCacheHook = (args, c) => {
    const cache = Reflect.apply(c, undefined, args)
    cache.fill(MemoCacheSentinel)
    return cache
}

let CompilerRuntime: ReactCompilerRuntime | null | undefined

function getReactCompilerRuntime() {
    if (CompilerRuntime === undefined) {
        const [module] = lookupModule(
            withSingleProp<ReactCompilerRuntime>('c').and(
                withDependencies([ReactModuleId]),
            ),
            { initialize: false },
        )

        CompilerRuntime = module ?? null
    }

    return CompilerRuntime
}

function applyWithMemoRefresh(
    fn: AnyFunction,
    args: unknown[],
    refresh: boolean,
) {
    if (!refresh) return Reflect.apply(fn, undefined, args)

    const unpatchUseMemo = instead(React, 'useMemo', refreshMemo)

    const runtime = getReactCompilerRuntime()
    const unpatchC = runtime ? instead(runtime, 'c', refreshMemoCache) : noop

    try {
        return Reflect.apply(fn, undefined, args)
    } finally {
        unpatchC()
        unpatchUseMemo()
    }
}

function DEBUG_warnUnpatchedModules() {
    if (!DEBUG_patchedNavigator) DEBUG_warn('SettingsNavigator was not patched')
    if (!SettingHookHarness) DEBUG_warn('SettingHookHarness was not found')
}

const DEBUG_warned = new Set<string>()

function DEBUG_warnOnce(message: string) {
    if (__DEV__ && !DEBUG_warned.has(message)) {
        DEBUG_warned.add(message)
        DEBUG_warn(message)
    }
}

function DEBUG_warn(message: string) {
    if (__DEV__)
        nativeLoggingHook(
            `\u001b[31m${message}\n${getCurrentStack()}\u001b[0m`,
            2,
        )
}
