import { getAssetIdByName } from '@kaoscord/assets'
import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { Design } from '@kaoscord/discord/design'
import { useState } from 'react'
import type { AssetId } from '@kaoscord/assets/types'

const {
    ActionSheet,
    BottomSheetTitleHeader,
    TableCheckboxRow,
    TableRadioGroup,
    TableRadioRow,
    TableRowGroup,
    TableSwitchRow,
} = Design

export const BrowseSortLabels = {
    name: 'Nome (A-Z)',
    size: 'Tamanho (menores primeiro)',
} as const

export type BrowseSortKey = keyof typeof BrowseSortLabels

const SortIcons: Record<BrowseSortKey, AssetId> = {
    name: getAssetIdByName('IdIcon')!,
    size: getAssetIdByName('DownloadIcon')!,
}

export interface BrowseFilterAndSortActionSheetProps {
    repos: Array<{ url: string; name: string | null }>
    checked: string[]
    setChecked: (urls: string[]) => void
    sort: BrowseSortKey
    setSort: (sort: BrowseSortKey) => void
    reverse: boolean
    setReverse: (reverse: boolean) => void
}

export default function BrowseFilterAndSortActionSheet({
    repos,
    checked,
    setChecked,
    sort,
    setSort,
    reverse,
    setReverse,
}: BrowseFilterAndSortActionSheetProps) {
    const [checked_, setChecked_] = useState(checked)
    const [reverse_, setReverse_] = useState(reverse)

    return (
        <ActionSheet>
            <BottomSheetTitleHeader title="Filtrar e ordenar" />
            <TableRowGroup hasIcons title="Filtrar por repositórios">
                {repos.map(repo => {
                    const isChecked = checked_.includes(repo.url)

                    return (
                        <TableCheckboxRow
                            key={repo.url}
                            label={repo.name ?? repo.url}
                            subLabel={repo.name ? repo.url : undefined}
                            value={repo.url}
                            checked={isChecked}
                            onPress={() => {
                                const v = isChecked
                                    ? checked_.filter(url => url !== repo.url)
                                    : [...checked_, repo.url]

                                setChecked(v)
                                setChecked_(v)
                            }}
                        />
                    )
                })}
            </TableRowGroup>
            <TableRadioGroup
                title="Ordenar por"
                defaultValue={sort}
                onChange={v => setSort(v as BrowseSortKey)}
            >
                {Object.entries(BrowseSortLabels).map(([key, label]) => (
                    <TableRadioRow
                        key={key}
                        icon={
                            <TableRowAssetIcon
                                id={SortIcons[key as BrowseSortKey]}
                            />
                        }
                        label={label}
                        value={key}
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
