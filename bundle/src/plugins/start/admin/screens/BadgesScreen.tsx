import Page from '@kaoscord/components/Page'
import { Design } from '@kaoscord/discord/design'
import { useState } from 'react'
import { Image, ScrollView, StyleSheet } from 'react-native'
import { badgeIdFrom } from '../format'
import { useLoad, usePanel } from '../hooks'
import { act, confirm, ErrorText, Muted } from '../ui'
import type { PanelBadge, PanelClient } from '../api'

const {
    Button,
    Stack,
    TableRow,
    TableRowGroup,
    TableSwitchRow,
    TextArea,
    TextInput,
} = Design

const styles = StyleSheet.create({
    icon: { width: 24, height: 24 },
})

interface Draft {
    id: string | null
    label: string
    description: string
    icon: string
    link: string
    premium: boolean
    position: string
}

const Empty: Draft = {
    id: null,
    label: '',
    description: '',
    icon: '',
    link: '',
    premium: false,
    position: '0',
}

const fromBadge = (badge: PanelBadge): Draft => ({
    id: badge.id,
    label: badge.label,
    description: badge.description,
    icon: badge.icon ?? '',
    link: badge.link ?? '',
    premium: badge.premium,
    position: String(badge.position),
})

const isHttps = (value: string) => !value || /^https:\/\/\S+$/i.test(value)

const loadBadges = (panel: PanelClient) => panel.badges()

export default function BadgesScreen() {
    const { panel, session } = usePanel()
    const owner = session?.role === 'owner'
    const { data, error, reload } = useLoad(loadBadges)
    const [draft, setDraft] = useState<Draft>(Empty)
    const [saving, setSaving] = useState(false)

    const id = draft.id ?? badgeIdFrom(draft.label)
    const position = Number(draft.position || 0)
    const iconOk = isHttps(draft.icon.trim())
    const linkOk = isHttps(draft.link.trim())
    const valid =
        id.length >= 2 &&
        draft.label.trim().length > 0 &&
        draft.description.trim().length > 0 &&
        iconOk &&
        linkOk &&
        Number.isInteger(position) &&
        position >= 0 &&
        position <= 1000

    const edit = (patch: Partial<Draft>) =>
        setDraft(current => ({ ...current, ...patch }))

    async function save() {
        if (!panel || !valid) return
        setSaving(true)
        const ok = await act(
            () =>
                panel.saveBadge(id, {
                    label: draft.label.trim(),
                    description: draft.description.trim(),
                    icon: draft.icon.trim() || null,
                    link: draft.link.trim() || null,
                    premium: draft.premium,
                    position,
                }),
            draft.id ? 'Badge salva' : 'Badge criada',
            session?.userId,
        )
        setSaving(false)
        if (ok) {
            setDraft(Empty)
            void reload()
        }
    }

    async function remove(badge: PanelBadge) {
        if (!panel) return
        if (
            !(await confirm(
                'Apagar badge?',
                `A badge ${badge.label} some do perfil de ${badge.count} ${badge.count === 1 ? 'pessoa' : 'pessoas'}. Isso não dá para desfazer.`,
                'Apagar',
                true,
            ))
        )
            return
        if (
            await act(
                () => panel.deleteBadge(badge.id),
                'Badge apagada',
                session?.userId,
            )
        ) {
            if (draft.id === badge.id) setDraft(Empty)
            void reload()
        }
    }

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={24}>
                    <Muted>
                        As badges aparecem no perfil de quem tem, só para quem
                        usa o KaosCord. Para dar uma badge, abra a conta em
                        Usuários e Premium.
                    </Muted>

                    {error && <ErrorText>{error}</ErrorText>}

                    {data && (
                        <TableRowGroup title={`Badges (${data.badges.length})`}>
                            {data.badges.length === 0 && (
                                <TableRow label="Nenhuma badge ainda" />
                            )}
                            {data.badges.map(badge => (
                                <TableRow
                                    key={badge.id}
                                    icon={
                                        badge.icon ? (
                                            <Image
                                                source={{ uri: badge.icon }}
                                                style={styles.icon}
                                            />
                                        ) : undefined
                                    }
                                    label={badge.label}
                                    subLabel={[
                                        badge.id,
                                        badge.premium
                                            ? 'todos com Premium'
                                            : `${badge.count} ${badge.count === 1 ? 'pessoa' : 'pessoas'}`,
                                        badge.description,
                                    ].join(' · ')}
                                    onPress={
                                        owner
                                            ? () => setDraft(fromBadge(badge))
                                            : undefined
                                    }
                                    trailing={
                                        owner && (
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                text="Apagar"
                                                onPress={() =>
                                                    void remove(badge)
                                                }
                                            />
                                        )
                                    }
                                />
                            ))}
                        </TableRowGroup>
                    )}

                    {owner && (
                        <Stack spacing={12}>
                            <TextInput
                                label={
                                    draft.id
                                        ? `Editar a badge ${draft.id}`
                                        : 'Nova badge'
                                }
                                placeholder="Nome (ex.: Apoiador)"
                                value={draft.label}
                                onChange={label => edit({ label })}
                                maxLength={40}
                                description={
                                    draft.id || !id ? undefined : `ID: ${id}`
                                }
                            />
                            <TextArea
                                placeholder="Descrição que aparece ao tocar na badge"
                                value={draft.description}
                                onChange={description => edit({ description })}
                                maxLength={120}
                            />
                            <TextInput
                                placeholder="Link https da imagem (opcional)"
                                value={draft.icon}
                                onChange={icon => edit({ icon })}
                                maxLength={500}
                                status={iconOk ? 'default' : 'error'}
                                errorMessage={
                                    iconOk
                                        ? undefined
                                        : 'Use um link que comece com https://'
                                }
                            />
                            <TextInput
                                placeholder="Link https ao tocar (opcional)"
                                value={draft.link}
                                onChange={link => edit({ link })}
                                maxLength={500}
                                status={linkOk ? 'default' : 'error'}
                                errorMessage={
                                    linkOk
                                        ? undefined
                                        : 'Use um link que comece com https://'
                                }
                            />
                            <TextInput
                                placeholder="Posição (0 aparece primeiro)"
                                value={draft.position}
                                onChange={value =>
                                    edit({ position: value.replace(/\D/g, '') })
                                }
                                maxLength={4}
                            />
                            <TableRowGroup>
                                <TableSwitchRow
                                    label="Para todos com Premium"
                                    subLabel="Quem tem Premium ativo ganha esta badge sozinho"
                                    value={draft.premium}
                                    onValueChange={premium => edit({ premium })}
                                />
                            </TableRowGroup>
                            <Button
                                text={draft.id ? 'Salvar badge' : 'Criar badge'}
                                loading={saving}
                                disabled={saving || !valid}
                                onPress={() => void save()}
                            />
                            {draft !== Empty && (
                                <Button
                                    variant="secondary"
                                    text="Cancelar"
                                    onPress={() => setDraft(Empty)}
                                />
                            )}
                        </Stack>
                    )}
                </Stack>
            </Page>
        </ScrollView>
    )
}
