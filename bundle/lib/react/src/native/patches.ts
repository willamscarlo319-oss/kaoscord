import { instead } from '@kaoscord/patcher'
import { ReactNative } from '..'
import { sAfterRunApplication, sBeforeRunApplication } from './_internal'
import { withRemount } from './remount'
import type { ComponentType } from 'react'

instead(ReactNative.AppRegistry, 'runApplication', function (args, orig) {
    for (const cb of sBeforeRunApplication)
        try {
            cb()
        } catch {}

    Reflect.apply(orig, this, args)

    for (const cb of sAfterRunApplication)
        try {
            cb()
        } catch {}
})

instead(ReactNative.AppRegistry, 'registerComponent', function (args, orig) {
    const [appKey, provider, ...rest] = args as [
        string,
        () => ComponentType<object>,
        ...unknown[],
    ]
    if (typeof provider !== 'function') return Reflect.apply(orig, this, args)

    let root: ComponentType<object> | undefined
    return Reflect.apply(orig, this, [
        appKey,
        () => {
            root ??= withRemount(provider())
            return root
        },
        ...rest,
    ])
})
