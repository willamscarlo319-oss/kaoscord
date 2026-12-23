import type { Metro } from '@kaoscord/modules/types'
import type { ReactNative } from '@kaoscord/react/types'

export type Asset = PackagerAsset | CustomAsset
export type AssetId = number

export type PackagerAsset = ReactNative.AssetsRegistry.PackagerAsset
export interface CustomAsset
    extends Pick<PackagerAsset, 'name' | 'width' | 'height' | 'type' | 'id'> {
    uri: string
    moduleId?: undefined
}

export type RegisterableAsset = Omit<CustomAsset, 'id'>

export interface AssetOverride {
    uri: string
    width?: number
    height?: number
    scale?: number
}

declare module '@kaoscord/react/types' {
    export namespace ReactNative {
        export namespace AssetsRegistry {
            export interface PackagerAsset {
                id: AssetId
                moduleId: Metro.ModuleID
            }
        }
    }
}
