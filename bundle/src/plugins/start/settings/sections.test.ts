import { describe, expect, test } from 'vitest'
import { cleanSections } from './sections'

const section = (label: string, ...settings: string[]) => ({ label, settings })
const account = section('Conta', 'ACCOUNT')

describe('cleanSections', () => {
    test('remove a seção de suporte', () =>
        expect(
            cleanSections([
                account,
                section(
                    'Suporte',
                    'SUPPORT',
                    'UPLOAD_DEBUG_LOGS',
                    'ACKNOWLEDGEMENTS',
                ),
            ]),
        ).toEqual([account]))

    test('remove a seção de staff', () =>
        expect(
            cleanSections([
                section('Staff Settings', 'SHOW_DEV_TOOLS', 'DESIGN_SYSTEM'),
                account,
            ]),
        ).toEqual([account]))

    test('remove a seção de desenvolvedor inteira', () =>
        expect(
            cleanSections([
                account,
                section(
                    'Configurações do desenvolvedor',
                    'APP_VERSION',
                    'DEVICE_INFO',
                    'CACHE_ACTIONS',
                    'REACT_COMPILER',
                ),
            ]),
        ).toEqual([account]))

    test('remove a seção de novidades', () => {
        expect(
            cleanSections([account, section('Novidades', 'CHANGE_LOG')]),
        ).toEqual([account])
        expect(
            cleanSections([account, section('Novidades', 'CHANGELOG')]),
        ).toEqual([account])
        expect(
            cleanSections([account, section('Novidades', 'WHATS_NEW_X')]),
        ).toEqual([account])
    })

    test('mantém as outras seções intactas', () => {
        const sections = [account, section('KaosCord', 'KaosCord')]
        expect(cleanSections(sections)).toEqual(sections)
    })
})
