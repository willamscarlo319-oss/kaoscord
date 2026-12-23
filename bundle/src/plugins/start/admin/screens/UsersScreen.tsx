import Page from '@kaoscord/components/Page'
import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { Design } from '@kaoscord/discord/design'
import { useNavigation } from '@react-navigation/native'
import { useCallback, useEffect, useState } from 'react'
import { ScrollView } from 'react-native'
import { RouteNames, Setting } from '../constants'
import { relativeTime } from '../format'
import { errorText, expireOn401, useDebounced, usePanel } from '../hooks'
import { ErrorText, Muted } from '../ui'
import type { NavigationProp } from '@react-navigation/core'
import type { AppUser } from '../api'

const { Button, Stack, TableRow, TableRowGroup, TableSwitchRow, TextInput } =
    Design

const Snowflake = /^\d{17,20}$/

export default function UsersScreen() {
    const navigation = useNavigation<NavigationProp<any>>()
    const { panel, session } = usePanel()
    const [search, setSearch] = useState('')
    const [premium, setPremium] = useState(false)
    const [users, setUsers] = useState<AppUser[]>([])
    const [total, setTotal] = useState(0)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const query = useDebounced(search.trim(), 400)

    const userId = session?.userId
    const load = useCallback(
        async (offset: number) => {
            if (!panel) return
            setLoading(true)
            setError(null)
            try {
                const page = await panel.users({
                    search: query,
                    premium,
                    offset,
                })
                setUsers(current =>
                    offset ? [...current, ...page.users] : page.users,
                )
                setTotal(page.total)
            } catch (failure) {
                setError(errorText(failure))
                expireOn401(failure, userId)
            } finally {
                setLoading(false)
            }
        },
        [panel, query, premium, userId],
    )

    useEffect(() => {
        void load(0)
    }, [load])

    const open = (id: string) =>
        navigation.navigate(RouteNames[Setting.AdminUser], { userId: id })

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={16}>
                    <TextInput
                        placeholder="Nome de usuário ou ID do Discord"
                        value={search}
                        onChange={setSearch}
                        isClearable
                        onClear={() => setSearch('')}
                    />
                    <TableRowGroup>
                        <TableSwitchRow
                            label="Só quem tem Premium"
                            value={premium}
                            onValueChange={setPremium}
                        />
                        {Snowflake.test(query) && (
                            <TableRow
                                icon={<TableRowAssetIcon name="IdIcon" />}
                                label={`Abrir a conta ${query}`}
                                subLabel="Mesmo que ela nunca tenha aberto o KaosCord"
                                arrow
                                onPress={() => open(query)}
                            />
                        )}
                    </TableRowGroup>

                    {error && <ErrorText>{error}</ErrorText>}

                    <TableRowGroup
                        title={`${total} ${total === 1 ? 'conta' : 'contas'}`}
                    >
                        {users.map(user => (
                            <TableRow
                                key={user.userId}
                                label={user.username ?? 'Sem nome'}
                                subLabel={[
                                    user.userId,
                                    user.version && `KaosCord ${user.version}`,
                                    `visto ${relativeTime(user.lastSeen, Date.now())}`,
                                    user.premium.length > 0 && 'Premium',
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                arrow
                                onPress={() => open(user.userId)}
                            />
                        ))}
                    </TableRowGroup>

                    {!loading && !error && users.length === 0 && (
                        <Muted>Nenhuma conta encontrada.</Muted>
                    )}

                    {users.length < total && (
                        <Button
                            variant="secondary"
                            text="Carregar mais"
                            loading={loading}
                            disabled={loading}
                            onPress={() => void load(users.length)}
                        />
                    )}
                </Stack>
            </Page>
        </ScrollView>
    )
}
