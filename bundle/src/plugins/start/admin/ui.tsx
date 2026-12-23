import {
    AlertActionCreators,
    ToastActionCreators,
} from '@kaoscord/discord/actions'
import { Design } from '@kaoscord/discord/design'
import { lookupGeneratedIconComponent } from '@kaoscord/utils/discord'
import { errorText, expireOn401 } from './hooks'
import type { ReactNode } from 'react'

const { AlertActionButton, AlertModal, Text } = Design

const CheckIcon = lookupGeneratedIconComponent('CircleCheckIcon')
const ErrorIcon = lookupGeneratedIconComponent('CircleErrorIcon')

export function toast(text: string, ok = true) {
    ToastActionCreators.open('KAOSCORD_ADMIN', {
        text,
        icon: ok ? CheckIcon : ErrorIcon,
    })
}

export function confirm(
    title: string,
    content: string,
    action: string,
    destructive = false,
) {
    return new Promise<boolean>(resolve => {
        AlertActionCreators.openAlert(
            'kaoscord.admin.confirm',
            <AlertModal
                title={title}
                content={content}
                actions={
                    <>
                        <AlertActionButton
                            variant={destructive ? 'destructive' : 'primary'}
                            text={action}
                            onPress={() => resolve(true)}
                        />
                        <AlertActionButton
                            variant="secondary"
                            text="Cancelar"
                            onPress={() => resolve(false)}
                        />
                    </>
                }
            />,
        )
    })
}

export async function act(
    work: () => Promise<unknown>,
    done: string,
    userId: string | undefined,
) {
    try {
        await work()
        toast(done)
        return true
    } catch (error) {
        toast(errorText(error), false)
        expireOn401(error, userId)
        return false
    }
}

export const Muted = ({ children }: { children: ReactNode }) => (
    <Text variant="text-sm/medium" color="text-muted">
        {children}
    </Text>
)

export const Trailing = ({ children }: { children: ReactNode }) => (
    <Text variant="text-md/semibold" color="text-default">
        {children}
    </Text>
)

export const ErrorText = ({ children }: { children: ReactNode }) => (
    <Text variant="text-sm/medium" color="text-feedback-critical">
        {children}
    </Text>
)
