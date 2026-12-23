import * as UtilsBitset from '@kaoscord/utils/bitset'
import * as UtilsCallback from '@kaoscord/utils/callback'
import defer * as UtilsDiscord from '@kaoscord/utils/discord'
import * as UtilsError from '@kaoscord/utils/error'
import * as UtilsModulesLazy from '@kaoscord/utils/modules/lazy'
import * as UtilsObject from '@kaoscord/utils/object'
import * as UtilsPromise from '@kaoscord/utils/promise'
import * as UtilsProxy from '@kaoscord/utils/proxy'
import * as UtilsReact from '@kaoscord/utils/react'
import * as UtilsTree from '@kaoscord/utils/tree'
import { guardIndexInitialized } from '.'
import type { PluginApiUtils } from '@kaoscord/utils/types'

export const utils = UtilsObject.defineLazyProperties(
    {
        bitset: UtilsBitset,
        callback: UtilsCallback,
        error: UtilsError,
        modules: { lazy: UtilsModulesLazy },
        object: UtilsObject,
        promise: UtilsPromise,
        proxy: UtilsProxy,
        tree: UtilsTree,
        react: UtilsReact,
    } as PluginApiUtils,
    {
        discord: () => {
            guardIndexInitialized('utils.discord')
            return UtilsDiscord
        },
    },
)
