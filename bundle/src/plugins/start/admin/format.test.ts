import { describe, expect, test } from 'vitest'
import {
    actionLabel,
    badgeIdFrom,
    expiryFromDays,
    formatDate,
    formatMoney,
    noticeKindLabel,
    relativeTime,
    sourceLabel,
} from './format'

const minute = 60_000
const day = 24 * 60 * minute

describe('format', () => {
    test('data no formato brasileiro', () => {
        expect(formatDate(new Date(2026, 11, 21, 9, 5).getTime())).toBe(
            '21/12/2026 09:05',
        )
    })

    test('tempo relativo', () => {
        const now = 1_000_000_000_000
        expect(relativeTime(now - 30_000, now)).toBe('agora')
        expect(relativeTime(now - 5 * minute, now)).toBe('há 5 min')
        expect(relativeTime(now - 3 * 60 * minute, now)).toBe('há 3 h')
        expect(relativeTime(now - day, now)).toBe('há 1 dia')
        expect(relativeTime(now - 40 * day, now)).toBe('há 40 dias')
    })

    test('nomes dos tipos de Premium e das ações', () => {
        expect(sourceLabel('paid')).toBe('Comprado')
        expect(sourceLabel('booster')).toBe('Impulso no servidor')
        expect(sourceLabel('manual')).toBe('Dado pela equipe')
        expect(actionLabel('premium.grant')).toBe('Deu Premium')
        expect(actionLabel('desconhecida')).toBe('desconhecida')
    })

    test('prazo em dias, ou vitalício', () => {
        expect(expiryFromDays(0, 1000)).toBeNull()
        expect(expiryFromDays(30, 1000)).toBe(1000 + 30 * day)
    })

    test('dinheiro em reais', () => {
        expect(formatMoney(15)).toBe('R$ 15,00')
        expect(formatMoney(1234.5)).toBe('R$ 1.234,50')
    })

    test('ações de badge e aviso têm nome em português', () => {
        expect(actionLabel('badge.grant')).toBe('Deu badge')
        expect(actionLabel('badge.revoke')).toBe('Tirou badge')
        expect(actionLabel('badge.save')).toBe('Salvou badge')
        expect(actionLabel('badge.delete')).toBe('Apagou badge')
        expect(actionLabel('notice.publish')).toBe('Publicou aviso')
        expect(actionLabel('notice.delete')).toBe('Apagou aviso')
    })

    test('o ID da badge sai do nome', () => {
        expect(badgeIdFrom('Apoiador do Mês')).toBe('apoiador-do-mes')
        expect(badgeIdFrom('  Ação!! Especial  ')).toBe('acao-especial')
        expect(badgeIdFrom('x'.repeat(50))).toBe('x'.repeat(32))
        expect(badgeIdFrom('🎉')).toBe('')
    })

    test('tipo do aviso tem nome em português', () => {
        expect(noticeKindLabel('notice')).toBe('Aviso')
        expect(noticeKindLabel('update')).toBe('Atualização')
    })
})
