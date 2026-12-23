import { AlertActionCreators } from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { getModules } from '@kaoscord/modules/finders'
import { withProps } from '@kaoscord/modules/finders/filters'
import { registerInternalPlugin } from '@kaoscord/plugins/_'
import { insteadJSX } from '@kaoscord/react/jsx-runtime'
import { createElement, isValidElement } from 'react'
import { Image, Linking } from 'react-native'
import { BadgesUrl, RefreshInterval, registry } from './constants'
import manifest from './manifest.json'
import { styles, useBadgeStyles } from './styles'
import { mapElementTree, patchRender } from './utils'
import type { FC, ReactElement, ReactNode } from 'react'
import type { ImageSourcePropType } from 'react-native'
import type { Badge, BadgeList } from './registry'
import type { RenderPatch } from './utils'

type BadgeStyles = ReturnType<typeof useBadgeStyles>

interface ProfileBadgeProps {
    id: string
    userId: string
    label: string
    source: ImageSourcePropType
    themeType: string
    badgeSize: number
}

interface ProfileBadgeRowsProps {
    userId: string
    badges: Array<{
        description: string
        icon: string
        id: string
        link?: string
    }>
    themeType: string
    showToastOnPress?: boolean
}

const DummyBadgeId = 'kaoscord_dummy_badge'
const DummyBadges = [
    { id: DummyBadgeId },
] as unknown as ProfileBadgeRowsProps['badges']

interface Storage {
    remote: BadgeList | null
}

async function fetchBadges(): Promise<unknown> {
    const response = await fetch(BadgesUrl)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
}

registerInternalPlugin<{ jsonStorage: Storage }>(manifest, {
    jsonStorage: { load: true, default: { remote: null } },
    async start({ cleanup, jsonStorage }) {
        const { remote } = await jsonStorage.get()
        registry.update(remote)

        const refresh = () =>
            fetchBadges()
                .then(list => {
                    registry.update(list)
                    return jsonStorage.set({ remote: list as BadgeList }, true)
                })
                .catch(() => {})
        void refresh()
        const timer = setInterval(refresh, RefreshInterval)
        cleanup(() => clearInterval(timer))

        const unsub = getModules(
            withProps<{ ProfileBadgeRows: FC<ProfileBadgeRowsProps> }>(
                'ProfileBadgeRows',
            ),
            ({ ProfileBadgeRows }) => {
                cleanup(
                    insteadJSX(ProfileBadgeRows, ([type, props, key], jsx) => {
                        if (
                            !registry.has(props.userId) ||
                            typeof type !== 'function'
                        )
                            return jsx(type, props, key)

                        return jsx(
                            patchRender(type, injectCustomBadges),
                            props.badges.length
                                ? props
                                : { ...props, badges: DummyBadges },
                            key,
                        )
                    }),
                )
            },
            { max: 1 },
        )

        cleanup(unsub)
    },
    stop({ plugin }) {
        plugin.requireReload()
    },
})

function isProfileBadgeElement(
    node: ReactNode,
): node is ReactElement<ProfileBadgeProps, FC<ProfileBadgeProps>> {
    if (!isValidElement(node) || typeof node.type !== 'function') return false

    const props = node.props as Partial<ProfileBadgeProps> | null
    return props != null && 'badgeSize' in props && 'userId' in props
}

const injectCustomBadges: RenderPatch<ProfileBadgeRowsProps> = (
    rendered,
    { userId },
) => {
    const userBadges = registry.of(userId)
    if (!userBadges.length) return rendered

    return mapElementTree(rendered, element => {
        const { children } = element.props
        if (!Array.isArray(children)) return

        const template = children.find(isProfileBadgeElement)
        if (!template) return

        const ProfileBadge = template.type
        const customBadges: ReactElement[] = []

        for (const { id, badge } of userBadges) {
            customBadges.push(
                createElement(
                    patchRender(ProfileBadge, patchCustomBadge, useBadgeStyles),
                    {
                        ...template.props,
                        key: `kaoscord-badge-${id}`,
                        id,
                        label: badge.label,
                        source: badge.icon,
                    },
                ),
            )
        }

        if (!customBadges.length) return

        return {
            children: [
                ...children.filter(
                    child =>
                        !isProfileBadgeElement(child) ||
                        child.props.id !== DummyBadgeId,
                ),
                ...customBadges,
            ],
        }
    })
}

const patchCustomBadge: RenderPatch<ProfileBadgeProps, BadgeStyles> = (
    rendered,
    { id },
    badgeStyles,
) => {
    const badge = registry.get(id)
    if (!badge) return rendered

    const { bnw, showDialog } = badge
    if (!bnw && !showDialog) return rendered

    let tinted = false
    let pressablePatched = false

    return mapElementTree(rendered, element => {
        if (bnw && !tinted && element.type === Image) {
            tinted = true
            return { style: [element.props.style, badgeStyles.tinted] }
        }

        if (
            showDialog &&
            !pressablePatched &&
            ('onPress' in element.props ||
                element.props.accessibilityRole === 'button')
        ) {
            pressablePatched = true
            return {
                onPress: () => openBadgeDialog(id, badge, badgeStyles),
            }
        }

        return undefined
    })
}

const { AlertActionButton, AlertModal, Stack, Text } = Design

function openBadgeDialog(
    id: string,
    { label, description, bnw, icon, link }: Badge,
    badgeStyles: BadgeStyles,
): void {
    AlertActionCreators.openAlert(
        `kaoscord-profile-badge-${id}`,
        <AlertModal
            title={
                <Stack style={styles.stack}>
                    <Image
                        source={icon}
                        style={[styles.display, bnw && badgeStyles.tinted]}
                    />
                    <Text
                        variant="heading-lg/bold"
                        color="mobile-text-heading-primary"
                    >
                        {label}
                    </Text>
                </Stack>
            }
            content={description}
            actions={
                link ? (
                    <>
                        <AlertActionButton
                            variant="primary"
                            text="Abrir link"
                            onPress={() => void Linking.openURL(link)}
                        />
                        <AlertActionButton variant="secondary" text="Fechar" />
                    </>
                ) : (
                    <AlertActionButton text="OK" />
                )
            }
        />,
    )
}
