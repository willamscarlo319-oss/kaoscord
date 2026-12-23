import * as PluginsApiConstants from '@kaoscord/plugins/constants'
import * as PluginsApiUtils from '@kaoscord/plugins/utils'

export interface PluginApiPlugins {
    utils: typeof import('@kaoscord/plugins/utils')
    constants: typeof import('@kaoscord/plugins/constants')
}

export const plugins: PluginApiPlugins = {
    constants: PluginsApiConstants,
    utils: PluginsApiUtils,
}
