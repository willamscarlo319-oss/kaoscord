import Page from '@kaoscord/components/Page'
import { Design } from '@kaoscord/discord/design'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { formatDate } from '../format'
import { useLoad, usePanel } from '../hooks'
import { act, confirm, ErrorText, Muted } from '../ui'
import type { AdminEntry, PanelClient } from '../api'

const { Button, Stack, TableRow, TableRowGroup, TextInput } = Design

const Snowflake = /^\d{17,20}$/

const loadTeam = (panel: PanelClient) => panel.admins()

export default function TeamScreen() {
    const { panel, session } = usePanel()
    const owner = session?.role === 'owner'
    const { data, error, reload } = useLoad(owner ? loadTeam : null)
    const [userId, setUserId] = useState('')
    const [note, setNote] = useState('')
    const [saving, setSaving] = useState(false)
    const id = userId.trim()

    if (!owner)
        return (
            <ScrollView>
                <Page>
                    <Muted>Só o dono vê a equipe.</Muted>
                </Page>
            </ScrollView>
        )

    async function add() {
        if (!panel) return
        if (
            !(await confirm(
                'Adicionar admin?',
                `A conta ${id} vai poder ver os usuários do KaosCord e dar e tirar o Premium dado pela equipe. Ela não vê pagamentos nem mexe na equipe.`,
                'Adicionar',
            ))
        )
            return
        setSaving(true)
        const ok = await act(
            () => panel.addAdmin(id, note.trim() || undefined),
            'Admin adicionado',
            session?.userId,
        )
        setSaving(false)
        if (ok) {
            setUserId('')
            setNote('')
            void reload()
        }
    }

    async function remove(admin: AdminEntry) {
        if (!panel) return
        if (
            !(await confirm(
                'Tirar admin?',
                `${admin.username ?? admin.userId} perde o acesso ao painel na hora, em todos os aparelhos.`,
                'Tirar',
                true,
            ))
        )
            return
        if (
            await act(
                () => panel.removeAdmin(admin.userId),
                'Admin tirado',
                session?.userId,
            )
        )
            void reload()
    }

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={24}>
                    {error && <ErrorText>{error}</ErrorText>}

                    {data && (
                        <TableRowGroup title="Donos">
                            {data.owners.map(ownerId => (
                                <TableRow
                                    key={ownerId}
                                    label={
                                        ownerId === session?.userId
                                            ? `@${session.username}`
                                            : ownerId
                                    }
                                    subLabel={ownerId}
                                />
                            ))}
                        </TableRowGroup>
                    )}

                    {data && (
                        <TableRowGroup title={`Admins (${data.admins.length})`}>
                            {data.admins.length === 0 && (
                                <TableRow label="Nenhum admin ainda" />
                            )}
                            {data.admins.map(admin => (
                                <TableRow
                                    key={admin.userId}
                                    label={admin.username ?? admin.userId}
                                    subLabel={[
                                        admin.userId,
                                        `desde ${formatDate(admin.addedAt)}`,
                                        admin.note,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    trailing={
                                        <Button
                                            size="sm"
                                            variant="destructive"
                                            text="Tirar"
                                            onPress={() => void remove(admin)}
                                        />
                                    }
                                />
                            ))}
                        </TableRowGroup>
                    )}

                    <Stack spacing={12}>
                        <TextInput
                            label="Adicionar admin"
                            placeholder="ID do Discord"
                            value={userId}
                            onChange={setUserId}
                            maxLength={20}
                            status={
                                id && !Snowflake.test(id) ? 'error' : 'default'
                            }
                            errorMessage={
                                id && !Snowflake.test(id)
                                    ? 'O ID tem de 17 a 20 números'
                                    : undefined
                            }
                        />
                        <TextInput
                            placeholder="Observação (opcional)"
                            value={note}
                            onChange={setNote}
                            maxLength={200}
                        />
                        <Button
                            text="Adicionar admin"
                            loading={saving}
                            disabled={saving || !Snowflake.test(id)}
                            onPress={() => void add()}
                        />
                    </Stack>
                </Stack>
            </Page>
        </ScrollView>
    )
}
