import Page from '@kaoscord/components/Page'
import TableRowAssetIcon from '@kaoscord/components/TableRowAssetIcon'
import { Design } from '@kaoscord/discord/design'
import { useNavigation } from '@react-navigation/native'
import { useEffect, useRef, useState } from 'react'
import { ScrollView } from 'react-native'
import { AdminApiError } from '../api'
import { RouteNames, Setting } from '../constants'
import { formatMoney, roleLabel } from '../format'
import { errorText, expireOn401, useLoad, usePanel } from '../hooks'
import { client, instance } from '../instance'
import { authorizeInApp, authorizeInBrowser } from '../login'
import { confirm, ErrorText, Muted, Trailing, toast } from '../ui'
import type { NavigationProp } from '@react-navigation/core'
import type { PanelClient, Session } from '../api'

const { Button, Card, Stack, TableRow, TableRowGroup, Text, TextInput } = Design

type Busy = null | 'app' | 'browser' | 'confirming'

const loadStats = (panel: PanelClient) => panel.stats()

function LoginView({ userId }: { userId: string | null }) {
    const [busy, setBusy] = useState<Busy>(null)
    const [error, setError] = useState<string | null>(null)
    const [verifier, setVerifier] = useState<string | null>(null)
    const [code, setCode] = useState('')
    const attempt = useRef<AbortController | null>(null)

    async function finish(session: Session) {
        if (session.userId !== userId) {
            await client
                .panel(session.token)
                .logout()
                .catch(() => {})
            throw new Error(
                'Você autorizou com outra conta do Discord. Entre com a conta que está aberta no app',
            )
        }
        instance.state?.saveSession(session)
        toast(`Você entrou como ${roleLabel(session.role)}`)
    }

    async function login(mode: 'app' | 'browser') {
        attempt.current?.abort()
        const controller = new AbortController()
        attempt.current = controller
        setBusy(mode)
        setError(null)
        setVerifier(null)
        setCode('')
        try {
            const config = await client.loginConfig()
            const inApp = mode === 'app' ? authorizeInApp(config) : null
            if (inApp) {
                const authorized = await inApp
                if (controller.signal.aborted) return
                if (!authorized) throw new Error('A autorização foi cancelada')
                await finish(await client.login(authorized))
                return
            }
            setBusy('browser')
            const ready = await authorizeInBrowser(
                client,
                config,
                controller.signal,
            )
            if (!controller.signal.aborted) setVerifier(ready)
        } catch (failure) {
            if (!controller.signal.aborted) setError(errorText(failure))
        } finally {
            if (attempt.current === controller) {
                attempt.current = null
                setBusy(null)
            }
        }
    }

    async function confirmCode() {
        if (!verifier) return
        setBusy('confirming')
        setError(null)
        try {
            await finish(await client.confirmBrowserLogin(verifier, code))
        } catch (failure) {
            setError(errorText(failure))
            if (
                failure instanceof AdminApiError &&
                failure.code !== 'WRONG_CODE' &&
                failure.code !== 'NETWORK'
            )
                setVerifier(null)
        } finally {
            setBusy(null)
        }
    }

    const cancel = () => {
        attempt.current?.abort()
        attempt.current = null
        setBusy(null)
        setVerifier(null)
    }

    return (
        <ScrollView keyboardShouldPersistTaps="handled">
            <Page>
                <Card>
                    <Stack spacing={12}>
                        <Text variant="heading-lg/bold" color="text-strong">
                            Painel de administração
                        </Text>
                        <Text variant="text-md/medium" color="text-default">
                            Para sua segurança, confirme que esta conta é sua
                            entrando com o Discord. O KaosCord recebe só o seu ID
                            e o seu nome de usuário. A sessão vale por 30 dias
                            neste aparelho.
                        </Text>
                        {busy === 'browser' && (
                            <Muted>
                                Autorize no navegador e volte para cá. A página
                                vai mostrar um código para você digitar aqui.
                            </Muted>
                        )}
                        {error && <ErrorText>{error}</ErrorText>}
                        {verifier ? (
                            <>
                                <TextInput
                                    label="Código mostrado no navegador"
                                    placeholder="XXXX-XXXX"
                                    value={code}
                                    onChange={setCode}
                                    maxLength={9}
                                    autoFocus
                                />
                                <Muted>
                                    Só digite um código que você mesmo viu no
                                    navegador. Ninguém da equipe vai pedir esse
                                    código.
                                </Muted>
                                <Button
                                    text="Confirmar"
                                    loading={busy === 'confirming'}
                                    disabled={
                                        busy === 'confirming' ||
                                        code.replace(/[^A-Za-z0-9]/g, '')
                                            .length !== 8
                                    }
                                    onPress={() => void confirmCode()}
                                />
                                <Button
                                    variant="secondary"
                                    text="Cancelar"
                                    onPress={cancel}
                                />
                            </>
                        ) : busy ? (
                            <Button
                                variant="secondary"
                                text="Cancelar"
                                onPress={cancel}
                            />
                        ) : (
                            <>
                                <Button
                                    text="Entrar com o Discord"
                                    onPress={() => void login('app')}
                                />
                                <Button
                                    variant="secondary"
                                    text="Entrar pelo navegador"
                                    onPress={() => void login('browser')}
                                />
                            </>
                        )}
                    </Stack>
                </Card>
            </Page>
        </ScrollView>
    )
}

function Dashboard({ session }: { session: Session }) {
    const navigation = useNavigation<NavigationProp<any>>()
    const { panel } = usePanel()
    const { data: stats, error, loading, reload } = useLoad(loadStats)
    const owner = session.role === 'owner'

    useEffect(() => {
        if (!panel) return
        panel
            .me()
            .then(me => {
                if (
                    me.role !== session.role ||
                    me.username !== session.username
                )
                    instance.state?.saveSession({ ...session, ...me })
            })
            .catch(failure => expireOn401(failure, session.userId))
    }, [panel, session])

    async function logout() {
        if (
            !(await confirm(
                'Sair do painel?',
                'Você vai precisar entrar com o Discord de novo para usar o painel neste aparelho.',
                'Sair',
            ))
        )
            return
        await panel?.logout().catch(() => {})
        instance.state?.clearSession(session.userId)
    }

    return (
        <ScrollView>
            <Page>
                <Stack spacing={24}>
                    <Card>
                        <Stack spacing={4}>
                            <Text variant="heading-md/bold" color="text-strong">
                                {`@${session.username}`}
                            </Text>
                            <Muted>{`${roleLabel(session.role)} do KaosCord`}</Muted>
                        </Stack>
                    </Card>

                    {error && <ErrorText>{error}</ErrorText>}

                    {stats && (
                        <TableRowGroup title="Resumo">
                            <TableRow
                                label="Contas que usam o KaosCord"
                                trailing={
                                    <Trailing>{stats.users.total}</Trailing>
                                }
                            />
                            <TableRow
                                label="Ativas nas últimas 24 horas"
                                trailing={
                                    <Trailing>{stats.users.active1d}</Trailing>
                                }
                            />
                            <TableRow
                                label="Ativas nos últimos 7 dias"
                                trailing={
                                    <Trailing>{stats.users.active7d}</Trailing>
                                }
                            />
                            <TableRow
                                label="Ativas nos últimos 30 dias"
                                trailing={
                                    <Trailing>{stats.users.active30d}</Trailing>
                                }
                            />
                            <TableRow
                                label="Com Premium"
                                subLabel={`${stats.premium.paid} comprados, ${stats.premium.booster} por impulso, ${stats.premium.manual} dados pela equipe`}
                                trailing={
                                    <Trailing>{stats.premium.total}</Trailing>
                                }
                            />
                            {stats.versions.length > 0 && (
                                <TableRow
                                    label="Versões mais usadas"
                                    subLabel={stats.versions
                                        .slice(0, 5)
                                        .map(v => `${v.version} (${v.count})`)
                                        .join(', ')}
                                />
                            )}
                            {stats.payments && (
                                <TableRow
                                    label="Vendas do Premium"
                                    subLabel={`${stats.payments.paid} ${stats.payments.paid === 1 ? 'venda' : 'vendas'}`}
                                    trailing={
                                        <Trailing>
                                            {formatMoney(
                                                stats.payments.revenue,
                                            )}
                                        </Trailing>
                                    }
                                />
                            )}
                        </TableRowGroup>
                    )}

                    <TableRowGroup title="Gerenciar">
                        <TableRow
                            icon={<TableRowAssetIcon name="GroupIcon" />}
                            label="Usuários e Premium"
                            subLabel="Procurar contas, dar e tirar Premium"
                            arrow
                            onPress={() =>
                                navigation.navigate(
                                    RouteNames[Setting.AdminUsers],
                                )
                            }
                        />
                        <TableRow
                            icon={<TableRowAssetIcon name="BadgeIcon" />}
                            label="Badges"
                            subLabel={
                                owner
                                    ? 'Criar, editar e apagar badges do KaosCord'
                                    : 'Ver as badges do KaosCord'
                            }
                            arrow
                            onPress={() =>
                                navigation.navigate(
                                    RouteNames[Setting.AdminBadges],
                                )
                            }
                        />
                        {owner && (
                            <TableRow
                                icon={
                                    <TableRowAssetIcon name="AnnouncementsIcon" />
                                }
                                label="Avisos"
                                subLabel="Mandar recados e atualizações na conversa KaosCord"
                                arrow
                                onPress={() =>
                                    navigation.navigate(
                                        RouteNames[Setting.AdminNotices],
                                    )
                                }
                            />
                        )}
                        {owner && (
                            <TableRow
                                icon={<TableRowAssetIcon name="ShieldIcon" />}
                                label="Equipe"
                                subLabel="Ver, adicionar e tirar administradores"
                                arrow
                                onPress={() =>
                                    navigation.navigate(
                                        RouteNames[Setting.AdminTeam],
                                    )
                                }
                            />
                        )}
                        {owner && (
                            <TableRow
                                icon={
                                    <TableRowAssetIcon name="ListBulletsIcon" />
                                }
                                label="Registro de ações"
                                subLabel="Quem entrou no painel e o que mudou"
                                arrow
                                onPress={() =>
                                    navigation.navigate(
                                        RouteNames[Setting.AdminAudit],
                                    )
                                }
                            />
                        )}
                    </TableRowGroup>

                    <TableRowGroup>
                        <TableRow
                            icon={<TableRowAssetIcon name="RefreshIcon" />}
                            label={
                                loading ? 'Atualizando...' : 'Atualizar resumo'
                            }
                            disabled={loading}
                            onPress={() => void reload()}
                        />
                        <TableRow
                            icon={<TableRowAssetIcon name="DoorExitIcon" />}
                            label="Sair do painel"
                            onPress={() => void logout()}
                        />
                    </TableRowGroup>
                </Stack>
            </Page>
        </ScrollView>
    )
}

export default function AdminScreen() {
    const { snapshot, session } = usePanel()
    return session ? (
        <Dashboard session={session} />
    ) : (
        <LoginView userId={snapshot.userId} />
    )
}
