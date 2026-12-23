import { withProps } from '@kaoscord/modules/finders/filters'
import { registerInternalPlugin } from '@kaoscord/plugins/_'
import { lazyModule } from '@kaoscord/utils/modules/lazy'
import manifest from './manifest.json'
import { withNonceArgs } from './nonce'

type MessageActions = {
    sendMessage(...args: unknown[]): unknown
    receiveMessage(...args: unknown[]): unknown
}

registerInternalPlugin(manifest, {
    start({ cleanup }) {
        cleanup(
            lazyModule(
                withProps<MessageActions>('sendMessage', 'receiveMessage'),
            ).instead('sendMessage', function (this: unknown, args, original) {
                return original.apply(this, withNonceArgs(args, Date.now()))
            }),
        )
    },
})
