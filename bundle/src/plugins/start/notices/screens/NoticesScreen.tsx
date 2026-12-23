import Page from '@kaoscord/components/Page'
import { Tokens } from '@kaoscord/discord/common/tokens'
import { Design } from '@kaoscord/discord/design'
import { useEffect, useRef } from 'react'
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native'
import KaosCordIcon from '~assets/KaosCordIcon'
import { formatNoticeDate } from '../format'
import { useNoticesSnapshot } from '../hooks'
import { instance } from '../instance'
import type { Notice } from '../notices'

const { Card, Stack, Text } = Design

const UpdateTitle = 'Nova versão do KaosCord'

const useStyles = Design.createStyles({
    tag: {
        borderRadius: 4,
        paddingHorizontal: 6,
        paddingVertical: 1,
        backgroundColor: Tokens.default.colors.BACKGROUND_MOD_SUBTLE,
    },
})

const styles = StyleSheet.create({
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    name: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    grow: {
        flex: 1,
    },
})

function OfficialTag() {
    const themed = useStyles()
    return (
        <View style={themed.tag}>
            <Text variant="text-xs/bold" color="text-strong">
                OFICIAL
            </Text>
        </View>
    )
}

function Author({ subtitle }: { subtitle: string }) {
    return (
        <View style={styles.row}>
            <Image source={KaosCordIcon} style={styles.avatar} />
            <View style={styles.grow}>
                <View style={styles.name}>
                    <Text variant="text-md/bold" color="text-strong">
                        KaosCord
                    </Text>
                    <OfficialTag />
                </View>
                <Text variant="text-xs/medium" color="text-muted">
                    {subtitle}
                </Text>
            </View>
        </View>
    )
}

function NoticeBubble({ notice }: { notice: Notice }) {
    const title =
        notice.title ?? (notice.kind === 'update' ? UpdateTitle : null)
    const { link } = notice

    return (
        <Card>
            <Stack spacing={8}>
                <Author subtitle={formatNoticeDate(notice.createdAt)} />
                {title && (
                    <Text variant="text-md/bold" color="text-strong">
                        {title}
                    </Text>
                )}
                <Text variant="text-md/normal" color="text-default">
                    {notice.body}
                </Text>
                {link && (
                    <Text
                        variant="text-md/semibold"
                        color="text-brand"
                        accessibilityRole="link"
                        onPress={() =>
                            void Linking.openURL(link).catch(() => {})
                        }
                    >
                        {link}
                    </Text>
                )}
            </Stack>
        </Card>
    )
}

export default function NoticesScreen() {
    const { notices, unread } = useNoticesSnapshot()
    const scroll = useRef<ScrollView>(null)

    useEffect(() => {
        if (unread > 0) instance.state?.markRead()
    }, [unread])

    return (
        <ScrollView
            ref={scroll}
            onContentSizeChange={() =>
                scroll.current?.scrollToEnd({ animated: false })
            }
        >
            <Page>
                <Author subtitle="Avisos e novidades da equipe do KaosCord" />
                {notices.length === 0 ? (
                    <Text variant="text-md/medium" color="text-muted">
                        Nenhum aviso por enquanto.
                    </Text>
                ) : (
                    notices.map(notice => (
                        <NoticeBubble key={notice.id} notice={notice} />
                    ))
                )}
                <Text variant="text-sm/medium" color="text-muted">
                    Não é possível responder a esta conversa.
                </Text>
            </Page>
        </ScrollView>
    )
}
