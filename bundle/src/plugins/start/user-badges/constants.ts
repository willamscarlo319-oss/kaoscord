import KaosCordIcon from '~assets/KaosCordIcon'
import Data from './data.json'
import { createBadgeRegistry } from './registry'
import type { Badge } from './registry'

export const BadgesUrl = 'https://kaoscord.squareweb.app/badges'
export const RefreshInterval = 30 * 60 * 1000

export const Badges: Record<string, Badge> = {
    kaoscord_team: {
        label: 'Equipe do KaosCord',
        description: 'Este usuário faz parte da equipe do KaosCord.',
        icon: KaosCordIcon,
        bnw: true,
        showDialog: true,
    },
}

export const UsersWithBadges = Data as Record<string, string[]>

export const registry = createBadgeRegistry({
    badges: Badges,
    users: UsersWithBadges,
    fallbackIcon: KaosCordIcon,
})
