import type { SettingsSection } from '@kaoscord/discord/modules/settings'

const HiddenSectionLabels = new Set(['Staff Settings', 'Novidades'])

const HiddenSectionSettings = new Set([
    'SUPPORT',
    'UPLOAD_DEBUG_LOGS',
    'ACKNOWLEDGEMENTS',
    'SHOW_DEV_TOOLS',
    'DESIGN_SYSTEM',
    'APP_VERSION',
    'DEVICE_INFO',
    'CACHE_ACTIONS',
    'REACT_COMPILER',
    'CHANGELOG',
    'CHANGE_LOG',
    'SETTINGS_CHANGELOG',
])

const isHiddenSetting = (setting: string) =>
    HiddenSectionSettings.has(setting) || setting.startsWith('WHATS_NEW')

const isHidden = ({ label, settings }: SettingsSection) =>
    HiddenSectionLabels.has(label) || settings.some(isHiddenSetting)

export function cleanSections(sections: SettingsSection[]): SettingsSection[] {
    return sections.filter(section => !isHidden(section))
}
