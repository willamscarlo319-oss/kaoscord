import { describe, expect, test, vi } from 'vitest'
import { Badges, registry, UsersWithBadges } from './constants'

vi.mock('~assets/KaosCordIcon', () => ({ default: 1 }))

describe('user-badges', () => {
    test('dono do KaosCord tem o selo da equipe', () =>
        expect(UsersWithBadges['1433132601270468768']).toContain(
            'kaoscord_team',
        ))
    test('todo selo atribuído existe', () => {
        for (const ids of Object.values(UsersWithBadges))
            for (const id of ids) expect(Badges).toHaveProperty(id)
    })
    test('o registro já conhece as badges do app', () =>
        expect(
            registry.of('1433132601270468768').map(entry => entry.id),
        ).toEqual(['kaoscord_team']))
})
