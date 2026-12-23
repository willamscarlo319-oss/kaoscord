import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { Design } from '@kaoscord/discord/design'
import { useState } from 'react'
import type { AssetId } from '@kaoscord/assets/types'
import type { AnyPlugin, InternalPluginMeta } from '@kaoscord/plugins/_'

export interface FilterAndSortActionSheetProps {
    filters: Record<
        string,
        {
            icon: AssetId
            desc?: string
            filter: (p: AnyPlugin, meta: InternalPluginMeta) => boolean
        }
    >
    filter: string[]
    setFilter: (filters: string[]) => void
    matchAll: boolean
    setMatchAll: (matchAll: boolean) => void
    sorts: Record<
        string,
        [icon: AssetId, (a: AnyPlugin, b: AnyPlugin) => number]
    >
    sort: string
    setSort: (fn: string) => void
    reverse: boolean
    setReverse: (reverse: boolean) => void
}

const {
    ActionSheet,
    BottomSheetTitleHeader,
    TableCheckboxRow,
    TableRadioGroup,
    TableRadioRow,
    TableRowGroup,
    TableSwitchRow,
} = Design

export default function FilterAndSortActionSheet({
    filters,
    filter,
    setFilter,
    matchAll,
    setMatchAll,
    sorts,
    sort,
    setSort,
    reverse,
    setReverse,
}: FilterAndSortActionSheetProps) {
    const [filter_, setFilter_] = useState(filter)
    const [sort_, setSort_] = useState(sort)
    const [reverse_, setReverse_] = useState(reverse)
    const [matchAll_, setMatchAll_] = useState(matchAll ?? false)

    return (
        <ActionSheet>
            <BottomSheetTitleHeader title="Filtrar e ordenar" />
            <TableRowGroup hasIcons title="Filtrar por">
                {Object.entries(filters).map(([label, { icon, desc }]) => {
                    const checked = filter_.includes(label)

                    return (
                        <TableCheckboxRow
                            key={label}
                            icon={<TableRowAssetIcon id={icon} />}
                            label={label}
                            subLabel={desc}
                            value={label}
                            checked={checked}
                            onPress={() => {
                                const v = checked
                                    ? filter_.filter(f => f !== label)
                                    : [...filter_, label]

                                setFilter(v)
                                setFilter_(v)
                            }}
                        />
                    )
                })}
            </TableRowGroup>
            <TableRowGroup>
                <TableSwitchRow
                    label="Corresponder a todos"
                    subLabel="Os plugins precisam corresponder a todos os filtros selecionados para aparecer."
                    value={matchAll_}
                    onValueChange={v => {
                        setMatchAll(v)
                        setMatchAll_(v)
                    }}
                />
            </TableRowGroup>
            <TableRadioGroup
                title="Ordenar por"
                defaultValue={sort_}
                onChange={v => {
                    setSort(v)
                    setSort_(v)
                }}
            >
                {Object.entries(sorts).map(([label, [icon]]) => (
                    <TableRadioRow
                        key={label}
                        icon={<TableRowAssetIcon id={icon} />}
                        label={label}
                        value={label}
                    />
                ))}
            </TableRadioGroup>
            <TableRowGroup>
                <TableSwitchRow
                    label="Inverter resultados"
                    value={reverse_}
                    onValueChange={v => {
                        setReverse(v)
                        setReverse_(v)
                    }}
                />
            </TableRowGroup>
        </ActionSheet>
    )
}
