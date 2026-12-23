import { defineLazyProperty } from '@kaoscord/utils/object'
import type { InitPluginApi } from '@kaoscord/plugins/types'

export function init({
    decorate,
    unscoped: {
        discord: {
            common: {
                logger: { Logger },
            },
        },
    },
}: InitPluginApi) {
    decorate(plugin => {
        defineLazyProperty(
            plugin.api,
            'logger',
            () => new Logger(`KaosCord > Plugins (${plugin.manifest.id})`),
        )
    })
}
