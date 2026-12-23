import { sAfterRunApplication, sBeforeRunApplication } from './_internal'

export { isAppRemountable, remountApp } from './remount'

import type { RunApplicationCallback } from '@kaoscord/react/types'

export function onRunApplication(callback: RunApplicationCallback) {
    sBeforeRunApplication.add(callback)
    return () => {
        sBeforeRunApplication.delete(callback)
    }
}

export function onRunApplicationFinished(callback: RunApplicationCallback) {
    sAfterRunApplication.add(callback)
    return () => {
        sAfterRunApplication.delete(callback)
    }
}
