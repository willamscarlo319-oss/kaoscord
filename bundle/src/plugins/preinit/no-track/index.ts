import { withDependencies, withProps } from '@kaoscord/modules/finders/filters'
import { instead } from '@kaoscord/patcher'
import { isPluginStartedLate, registerInternalPlugin } from '@kaoscord/plugins/_'
import { noop } from '@kaoscord/utils/callback'
import { getCurrentStack } from '@kaoscord/utils/error'
import { lazyModule } from '@kaoscord/utils/modules/lazy'
import manifest from './manifest.json'

const telemetryEndpoints = new Set([
    '/science',
    '/metrics',
    '/metrics/v2',
    '/beaker',
])

const fakeSentryCarrier = new Proxy(
    {
        encodePolyfill: () => new Uint8Array(),
        decodePolyfill: () => '',
        version: '',
        _versions: [] as PropertyKey[],
    },
    {
        get: (target, prop) => {
            if (target._versions.includes(prop)) return target
            if (target[prop as keyof typeof target])
                return target[prop as keyof typeof target]
        },
        set: (target, prop, value) => {
            if (prop === 'version') {
                target._versions.push(value)
                return (target.version = value)
            } else return value
        },
    },
)

const EmptyResponse = {
    ok: true,
    status: 204,
    body: null,
    text: '',
    headers: {},
}

const getFakeCarrier = () => fakeSentryCarrier

registerInternalPlugin(manifest, {
    preInit({ cleanup, plugin }) {
        if (isPluginStartedLate(plugin)) plugin.requireReload()

        const SentryUtils = lazyModule(
            withProps<{
                profiledRootComponent<T>(x: T): T
                addBreadcrumb(): void
                setTags(): void
                setUser(): void
            }>('profiledRootComponent'),
        )

        cleanup(
            SentryUtils.instead('profiledRootComponent', args => args[0]),
            SentryUtils.instead('addBreadcrumb', noop),
            SentryUtils.instead('setTags', noop),
            SentryUtils.instead('setUser', noop),
        )

        cleanup(lazyModule(withProps('initSentry')).instead('initSentry', noop))

        cleanup(
            lazyModule(
                withProps<{
                    reactNavigationIntegration(): {
                        registerNavigationContainer(): void
                    }
                    getReactNavigationIntegration(): unknown
                }>(
                    'reactNavigationIntegration',
                    'getReactNavigationIntegration',
                ),
            ).after('reactNavigationIntegration', integration => {
                integration.registerNavigationContainer = noop
                return integration
            }),
        )

        if (
            Object.getOwnPropertyDescriptor(globalThis, '__SENTRY__')
                ?.configurable
        )
            Object.defineProperty(globalThis, '__SENTRY__', {
                configurable: false,
                get: getFakeCarrier,
                set: () => {
                    if (__DEV__) warnSetSentry(getCurrentStack())
                    return getFakeCarrier()
                },
            })
    },
    init({ cleanup }) {
        const AnalyticsUtils = lazyModule(
            withProps<{
                trackNetworkAction: () => void
                default: {
                    track: () => void
                    AnalyticsActionHandlers: Record<string, () => void>
                }
            }>('trackNetworkAction'),
        )

        cleanup(
            AnalyticsUtils.prop('default').instead('track', noop),
            AnalyticsUtils.instead('trackNetworkAction', noop),
            AnalyticsUtils.prop('default')
                .prop('AnalyticsActionHandlers')
                .use(handlers => {
                    const unpatches = Object.keys(handlers).map(key =>
                        instead(handlers, key, noop),
                    )
                    return () => {
                        for (const unpatch of unpatches) unpatch()
                    }
                }),
        )
    },
    start({
        cleanup,
        logger,
        unscoped: {
            discord: {
                common: {
                    flux: { DispatcherModuleId },
                },
            },
        },
    }) {
        const useTrackImpression = lazyModule(
            withProps<{
                default: () => void
                trackImpression: () => void
            }>('trackImpression'),
        )

        cleanup(
            useTrackImpression.instead('trackImpression', noop),
            useTrackImpression.instead('default', noop),
        )

        cleanup(
            lazyModule(
                withProps('track').and(
                    withDependencies(
                        withDependencies.partial([DispatcherModuleId]),
                    ),
                ),
            ).use(AnalyticsTrackingActionCreators => {
                logger.info('Patching AnalyticsTrackActionCreators...')
                return instead(AnalyticsTrackingActionCreators, 'track', noop)
            }),
        )

        cleanup(
            lazyModule(withProps('HTTP', 'post'))
                .prop('HTTP')
                .use(HTTP => {
                    logger.log('Patching HTTPUtils...')

                    return instead(HTTP, 'post', (args, original) => {
                        const [{ url }] = args
                        if (telemetryEndpoints.has(url))
                            return Promise.resolve(EmptyResponse)

                        return original.apply(this, args)
                    })
                }),
        )
    },
    stop({ plugin }) {
        plugin.requireReload()
    },
})

function warnSetSentry(stack: string) {
    nativeLoggingHook(
        `\u001b[33mNo Track: Attempt to set __SENTRY__\n${stack}\u001b[0m`,
        2,
    )
}
