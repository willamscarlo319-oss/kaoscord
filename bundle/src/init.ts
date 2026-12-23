import '@kaoscord/react/init'
import '@kaoscord/json-storage/init'

import { onRunApplication } from '@kaoscord/react/native'
import { onError } from '~index'

const unsub = onRunApplication(() => {
    unsub()

    try {
        // @as-require
        import('./start')
    } catch (e) {
        onError(e)
    }
})

// @as-require
import '~/plugins/init'
// @as-require
import '@kaoscord/plugins/init'
