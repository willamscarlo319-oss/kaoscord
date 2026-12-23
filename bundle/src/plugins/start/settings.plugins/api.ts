import type { AssetId } from '@kaoscord/assets/types'
import type { FunctionComponent } from 'react'
import type { ImageStyle, StyleProp } from 'react-native'

export interface PluginSettingsApi {
    showPluginOptionsSheet(id: string): void
    openPluginSettings(id: string): void
    hasPluginSettings(id: string): boolean
    claimPlugins(match: PluginMatch): () => void
    PluginsPage: FunctionComponent<PluginsPageProps>
    BrowsePage: FunctionComponent<BrowsePageProps>
    components: PluginSettingsComponents
    listAvailable?(match: PluginMatch): Promise<AvailablePlugin[]>
    installAndStart?(id: string): Promise<void>
}

export interface AvailablePlugin {
    id: string
    name: string
    description: string
    size?: number
}

export interface PluginSettingsComponents {
    PluginIcon: FunctionComponent<PluginIconProps>
    NavigatorHeaderWithIcon: FunctionComponent<NavigatorHeaderWithIconProps>
}

export interface PluginIconProps {
    icon?: string
    defaultIcon?: AssetId
    size?: number
    danger?: boolean
    tintColor?: string
    style?: StyleProp<ImageStyle>
}

export interface NavigatorHeaderWithIconProps {
    title: string
    subtitle?: string
    icon?: string
}

export interface PluginMatchInfo {
    id: string
    name: string
    description: string
    author: string
    dependencies: Record<string, { optional: boolean }>
    library: boolean
}

export type PluginMatch = (plugin: PluginMatchInfo) => boolean

export interface PluginsPageProps {
    match: PluginMatch
    onBrowse?: () => void
}

export interface BrowsePageProps {
    match: PluginMatch
    empty?: string
}

declare module '@kaoscord/plugins/types' {
    interface PluginApi<O extends PluginApiExtensionsOptions> {
        pluginSettings: PluginSettingsApi
    }
}
