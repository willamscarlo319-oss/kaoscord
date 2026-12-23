import { tmpdir } from 'os'
import { join } from 'path'

export const TypesPackageScope = 'kaoscord'

export const TypesPackageName = `@${TypesPackageScope}/types`

export const TypesPackageDependencies = ['buffer']

export const TypesPackagePeerDependencies = [
    '@gorhom/bottom-sheet',
    '@react-native-clipboard/clipboard',
    '@react-native-community/netinfo',
    '@react-navigation/core',
    '@react-navigation/native',
    '@react-navigation/stack',
    '@shopify/flash-list',
    '@types/node',
    'react',
    'react-native',
    'react-native-gesture-handler',
    'react-native-reanimated',
    'react-native-safe-area-context',
    'zustand',
]

export const TypesPackageOptionalPeerDependencies = [
    '@gorhom/bottom-sheet',
    '@react-native-clipboard/clipboard',
    '@react-native-community/netinfo',
    '@react-navigation/core',
    '@react-navigation/native',
    '@react-navigation/stack',
    '@shopify/flash-list',
    '@types/node',
    'react-native-safe-area-context',
    'zustand',
]

export const Paths = {
    lib: 'lib',
    consumerGlobals: join('types', 'globals.consumers.ts'),
    output: join('dist', 'types'),
    outputTemp: join('dist', 'types', 'tmp'),
    tsconfig: 'tsconfig.typegen.json',
    verify: join(tmpdir(), 'kaoscord-types-verify'),
} as const

export const Exports = {
    types: 'index.d.ts',
    globals: 'globals.d.ts',
    modules: 'modules.json',
    importMap: 'modules.importmap.json',
    hiddenTypes: 'hidden.d.ts',
    hiddenModules: 'modules.hidden.json',
    hiddenImportMap: 'modules.hidden.importmap.json',
    manifest: 'package.json',
} as const

export const PluginTypes: GeneratedEntry[] = [
    {
        entry: 'plugins/settings.plugins',
        path: join('src', 'plugins', 'start', 'settings.plugins', 'api.ts'),
        declaration: 'plugins/settings.plugins.d.ts',
    },
]

export interface ApiRoot {
    name: string
    access: string
    hidden: boolean
}

export const PublicApi: ApiRoot = {
    name: 'kaoscord',
    access: 'kaoscord',
    hidden: false,
}

export const HiddenApi: ApiRoot = {
    name: 'kaoscord.hidden',
    access: 'kaoscord.hidden!',
    hidden: true,
}

export type TrimLeadingDot<T extends string> = T extends `.${infer R}`
    ? R extends `/${infer S}`
        ? S
        : R
    : T

export type ExportInterop = 'default'

export const NoGlobal = Symbol('no global')
export type NoGlobal = typeof NoGlobal

export type ExportBinding<T extends string> =
    | [name: T, global: string | NoGlobal, interop?: ExportInterop]
    | { from: T; into: string; global: string }

export interface NormalizedBinding {
    name: string
    into?: string
    global?: string
    interop?: ExportInterop
}

export interface MergeSource {
    name: string
    path: string
    global?: string
}

export interface GeneratedEntry {
    entry: string
    path: string
    declaration: string
}

export interface ModuleNames {
    name: string
    specifier: string
    internalSpecifier: string
}

export interface LibraryModule extends GeneratedEntry, ModuleNames {
    source?: string
    root: ApiRoot
    global?: string
    interop?: ExportInterop
}

export interface ImportMapModule {
    specifier: string
    global: string
    interop?: ExportInterop
}

export interface ImportMap {
    file: string
    root: ApiRoot
    modules: ImportMapModule[]
}

export type ImportMapEntry = string | { global: string; interop: ExportInterop }
