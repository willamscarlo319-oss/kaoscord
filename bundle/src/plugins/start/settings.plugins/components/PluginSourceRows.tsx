import { TableRowAssetIcon } from '@kaoscord/components'
import { Design } from '@kaoscord/discord/design'
import type { PluginRef } from '../utils/repos'

const { TableRow } = Design

export function RepositoryPickerRow({
    text,
    onPress,
}: {
    text: string
    onPress?: () => void
}) {
    return (
        <TableRow
            icon={<TableRowAssetIcon name="GlobeEarthIcon" />}
            label="Repositório"
            subLabel={text}
            arrow={Boolean(onPress)}
            onPress={onPress}
        />
    )
}

export function RefPickerRow({
    pluginRef,
    version,
    onPress,
}: {
    pluginRef: PluginRef | undefined
    version: string
    onPress?: () => void
}) {
    const channel =
        pluginRef?.type === 'channel'
            ? pluginRef.compatible
                ? pluginRef.channel
                : `${pluginRef.channel} (exato)`
            : null

    return (
        <TableRow
            icon={<TableRowAssetIcon name="LocationIcon" />}
            label={channel ? 'Canal' : 'Versão'}
            subLabel={channel ? `${channel} • ${version}` : version}
            arrow={Boolean(onPress)}
            onPress={onPress}
        />
    )
}
