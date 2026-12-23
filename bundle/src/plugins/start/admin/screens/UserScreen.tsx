import Page from '@kaoscord/components/Page'
import { Design } from '@kaoscord/discord/design'
import { Clipboard } from '@kaoscord/externals/react-native-clipboard'
import { useRoute } from '@react-navigation/native'
import { useCallback, useState } from 'react'
import { ScrollView } from 'react-native'
import {
    expiryFromDays,
    formatDate,
    formatMoney,
    roleLabel,
    sourceLabel,
} from '../format'
import { useLoad, usePanel } from '../hooks'
import { act, confirm, ErrorText, Muted, toast } from '../ui'
import type { RouteProp } from '@react-navigation/core'
import type { PanelBadge, PanelClient, PremiumEntry } from '../api'

const {
    Button,
    Stack,
    TableRadioGroup,
    TableRadioRow,
    TableRow,
    TableRowGroup,
    Text,
    TextInput,
} = Design

const Durations: Array<[days: number, label: string]> = [
    [7, '7 dias'],
    [30, '30 dias'],
    [90, '90 dias'],
    [365, '1 ano'],
    [0, 'Para sempre'],
]

const loadBadges = (panel: PanelClient) => panel.badges()

const PaymentStatus: Record<string, string> = {
    paid: 'Pago',
    review: 'Em análise',
    pending: 'Esperando o Pix',
    creating: 'Criando',
    expired: 'Venceu',
    failed: 'Falhou',
}

function premiumText(entry: PremiumEntry) {
    const until = entry.expiresAt
        ? `${entry.active ? 'vence' : 'venceu'} em ${formatDate(entry.expiresAt)}`
        : 'para sempre'
    return [`desde ${formatDate(entry.grantedAt)}`, until, entry.note]
        .filter(Boolean)
        .join(' · ')
}

export default function UserScreen() {
    const { params } =
        useRoute<RouteProp<{ user: { userId: string } }, 'user'>>()
    const userId = params?.userId ?? ''
    const { panel, session } = usePanel()
    const loadUser = useCallback((p: PanelClient) => p.user(userId), [userId])
    const { data, error, reload } = useLoad(loadUser)
    const badges = useLoad(loadBadges)
    const [days, setDays] = useState(30)
    const [note, setNote] = useState('')
    const [saving, setSaving] = useState(false)
    const owner = session?.role === 'owner'
    const name = data?.user?.username ?? userId

    async function grant() {
        if (!panel) return
        const label = Durations.find(([d]) => d === days)?.[1] ?? ''
        if (
            !(await confirm(
                'Dar Premium?',
                `${name} vai ter o Premium ${days ? `por ${label}` : 'para sempre'}. Se já tiver um Premium dado pela equipe, o prazo é trocado por este.`,
                'Dar Premium',
            ))
        )
            return
        setSaving(true)
        const ok = await act(
            () =>
                panel.grantPremium(userId, {
                    source: 'manual',
                    expiresAt: expiryFromDays(days, Date.now()),
                    note: note.trim() || undefined,
                }),
            'Premium dado',
            session?.userId,
        )
        setSaving(false)
        if (ok) {
            setNote('')
            void reload()
        }
    }

    async function revoke(entry: PremiumEntry) {
        if (!panel) return
        if (
            !(await confirm(
                'Tirar o Premium?',
                `${name} perde o Premium "${sourceLabel(entry.source)}".${entry.source === 'paid' ? ' Este foi comprado: tire só em caso de reembolso.' : ''}`,
                'Tirar',
                true,
            ))
        )
            return
        if (
            await act(
                () => panel.revokePremium(userId, entry.source),
                'Premium tirado',
                session?.userId,
            )
        )
            void reload()
    }

    async function toggleBadge(badge: PanelBadge, has: boolean) {
        if (!panel) return
        if (
            has &&
            !(await confirm(
                'Tirar a badge?',
                `${name} perde a badge ${badge.label}.`,
                'Tirar',
                true,
            ))
        )
            return
        if (
            await act(
                () =>
                    has
                        ? panel.revokeBadge(userId, badge.id)
                        : panel.grantBadge(userId, badge.id),
                has ? 'Badge tirada' : 'Badge dada',
                session?.userId,
            )
        ) {
            void reload()
            void badges.reload()
        }
    }

    const manual = badges.data?.badges.filter(badge => !badge.premium) ?? []

    const copyId = () => {
        Clipboard.setString(userId)
        toast('ID copiado')
    }

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Stack spacing={24}>
                    {error && <ErrorText>{error}</ErrorText>}

                    <TableRowGroup title="Conta">
                        <TableRow
                            label="ID do Discord"
                            subLabel={userId}
                            onPress={copyId}
                        />
                        {data?.user ? (
                            <>
                                <TableRow
                                    label="Nome de usuário"
                                    subLabel={data.user.username ?? 'Sem nome'}
                                />
                                <TableRow
                                    label="Versão do KaosCord"
                                    subLabel={
                                        data.user.version ?? 'Desconhecida'
                                    }
                                />
                                <TableRow
                                    label="Versão do Discord"
                                    subLabel={
                                        data.user.discordVersion ??
                                        'Desconhecida'
                                    }
                                />
                                <TableRow
                                    label="Primeira vez no KaosCord"
                                    subLabel={formatDate(data.user.firstSeen)}
                                />
                                <TableRow
                                    label="Última vez no KaosCord"
                                    subLabel={formatDate(data.user.lastSeen)}
                                />
                            </>
                        ) : (
                            data && (
                                <TableRow label="Esta conta nunca abriu o KaosCord" />
                            )
                        )}
                        {data?.role && (
                            <TableRow
                                label="Cargo"
                                subLabel={roleLabel(data.role)}
                            />
                        )}
                    </TableRowGroup>

                    {data && (
                        <TableRowGroup title="Premium">
                            {data.premium.length === 0 && (
                                <TableRow label="Sem Premium" />
                            )}
                            {data.premium.map(entry => (
                                <TableRow
                                    key={entry.source}
                                    label={`${sourceLabel(entry.source)}${entry.active ? '' : ' (vencido)'}`}
                                    subLabel={premiumText(entry)}
                                    trailing={
                                        (owner ||
                                            entry.source === 'manual') && (
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                text="Tirar"
                                                onPress={() =>
                                                    void revoke(entry)
                                                }
                                            />
                                        )
                                    }
                                />
                            ))}
                        </TableRowGroup>
                    )}

                    {data && (
                        <Stack spacing={12}>
                            <TableRadioGroup
                                title="Dar Premium"
                                value={days}
                                onChange={(value: number) => setDays(value)}
                            >
                                {Durations.map(([value, label]) => (
                                    <TableRadioRow
                                        key={value}
                                        label={label}
                                        value={value}
                                    />
                                ))}
                            </TableRadioGroup>
                            <TextInput
                                label="Motivo (opcional)"
                                placeholder="Ex.: sorteio de dezembro"
                                value={note}
                                onChange={setNote}
                                maxLength={200}
                            />
                            <Button
                                text="Dar Premium"
                                loading={saving}
                                disabled={saving}
                                onPress={() => void grant()}
                            />
                        </Stack>
                    )}

                    {data && manual.length > 0 && (
                        <TableRowGroup title="Badges">
                            {manual.map(badge => {
                                const has = data.badges.includes(badge.id)
                                return (
                                    <TableRow
                                        key={badge.id}
                                        label={badge.label}
                                        subLabel={
                                            has
                                                ? 'Tem esta badge'
                                                : badge.description
                                        }
                                        trailing={
                                            <Button
                                                size="sm"
                                                variant={
                                                    has
                                                        ? 'destructive'
                                                        : 'secondary'
                                                }
                                                text={has ? 'Tirar' : 'Dar'}
                                                onPress={() =>
                                                    void toggleBadge(badge, has)
                                                }
                                            />
                                        }
                                    />
                                )
                            })}
                        </TableRowGroup>
                    )}

                    {data?.payments && (
                        <TableRowGroup title="Pagamentos">
                            {data.payments.length === 0 && (
                                <TableRow label="Nenhum pagamento" />
                            )}
                            {data.payments.map(payment => (
                                <TableRow
                                    key={payment.id}
                                    label={`${formatMoney(payment.amount)} · ${PaymentStatus[payment.status] ?? payment.status}`}
                                    subLabel={`${formatDate(payment.paidAt ?? payment.createdAt)} · ${payment.id}`}
                                />
                            ))}
                        </TableRowGroup>
                    )}

                    {!owner && data && (
                        <Muted>
                            Admins dão e tiram só o Premium dado pela equipe. O
                            comprado e o de impulso só o dono mexe.
                        </Muted>
                    )}
                    {!data && !error && (
                        <Text variant="text-md/medium" color="text-muted">
                            Carregando...
                        </Text>
                    )}
                </Stack>
            </Page>
        </ScrollView>
    )
}
