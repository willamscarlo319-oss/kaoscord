import type { NoticeKind, PremiumSource, Role } from './api'

const Minute = 60_000
const Hour = 60 * Minute
const Day = 24 * Hour

const pad = (value: number) => String(value).padStart(2, '0')

export function formatDate(ms: number) {
    const date = new Date(ms)
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function relativeTime(ms: number, now: number) {
    const elapsed = Math.max(0, now - ms)
    if (elapsed < Minute) return 'agora'
    if (elapsed < Hour) return `há ${Math.floor(elapsed / Minute)} min`
    if (elapsed < Day) return `há ${Math.floor(elapsed / Hour)} h`
    const days = Math.floor(elapsed / Day)
    return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
}

const SourceLabels: Record<PremiumSource, string> = {
    paid: 'Comprado',
    booster: 'Impulso no servidor',
    manual: 'Dado pela equipe',
}

export const sourceLabel = (source: PremiumSource) => SourceLabels[source]

const RoleLabels: Record<Role, string> = { owner: 'Dono', admin: 'Admin' }

export const roleLabel = (role: Role) => RoleLabels[role]

const ActionLabels: Record<string, string> = {
    login: 'Entrou no painel',
    'premium.grant': 'Deu Premium',
    'premium.revoke': 'Tirou Premium',
    'admin.add': 'Adicionou admin',
    'admin.remove': 'Tirou admin',
    'badge.save': 'Salvou badge',
    'badge.delete': 'Apagou badge',
    'badge.grant': 'Deu badge',
    'badge.revoke': 'Tirou badge',
    'notice.publish': 'Publicou aviso',
    'notice.delete': 'Apagou aviso',
}

export const actionLabel = (action: string) => ActionLabels[action] ?? action

export const expiryFromDays = (days: number, now: number) =>
    days > 0 ? now + days * Day : null

export function formatMoney(value: number) {
    const [whole, cents] = value.toFixed(2).split('.')
    return `R$ ${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${cents}`
}

export const badgeIdFrom = (label: string) =>
    label
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32)
        .replace(/-+$/, '')

const NoticeKinds: Record<NoticeKind, string> = {
    notice: 'Aviso',
    update: 'Atualização',
}

export const noticeKindLabel = (kind: NoticeKind) => NoticeKinds[kind]
