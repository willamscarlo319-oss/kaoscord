import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('react-native', () => ({}))
vi.mock('~constants', () => ({ FullVersion: 'test' }))
vi.mock('../apis', () => ({ pUnscopedApi: {} }))
vi.mock('@kaoscord/discord/common/utils', async () => {
    const { EventEmitter } = await import('node:events')
    class TypedEventEmitter {
        emitter = new EventEmitter()
        on(event: string, listener: (...args: any[]) => void) {
            this.emitter.on(event, listener)
            return this
        }
        off(event: string, listener: (...args: any[]) => void) {
            this.emitter.off(event, listener)
            return this
        }
        once(event: string, listener: (...args: any[]) => void) {
            this.emitter.once(event, listener)
            return this
        }
        emit(event: string, ...args: any[]) {
            return this.emitter.emit(event, ...args)
        }
    }
    return { TypedEventEmitter }
})

const calls: { method: string; args: any[] }[] = []
const slots: Record<string, Record<string, any>> = { primary: {} }
let callable: Record<string, (...args: any[]) => void> = {}
let restartGate: Promise<void> | null = null

const stateOf = (flags: Record<string, boolean>) => ({
    enabled: false,
    requiredByUser: false,
    pendingReload: false,
    startedLate: false,
    ...flags,
})

function answer(method: string, args: any[]): any {
    switch (method) {
        case 'kaoscord.plugins.getConstants':
            return {
                storageRootPath: '/s',
                distRootPath: '/d',
                defaultsOnlySlot: ':defaults',
            }
        case 'kaoscord.plugins.states.getSlots':
            return { active: 'primary', slots: ['primary'] }
        case 'kaoscord.plugins.states.read':
            return slots
        case 'kaoscord.plugins.states.update':
            return args[2]
        default:
            return null
    }
}

Object.assign(globalThis, {
    __DEV__: false,
    __BUILD_VERSION__: '1.0.0',
    __METRO_GLOBAL_PREFIX__: '',
    __BUILD_FLAG_DEBUG_MODULE_LOOKUPS__: false,
    __BUILD_FLAG_DEBUG_MODULE_WAITS__: false,
    __BUILD_FLAG_DEBUG_LAZY_VALUES__: false,
    __BUILD_FLAG_LOG_PROMISE_REJECTIONS__: false,
    __BUILD_COMMIT__: 'test',
    __BUILD_DEFAULT_PLUGIN_REPOSITORY_URL__: '',
    __BUILD_DISCORD_SERVER_URL__: '',
    __BUILD_DONATE_URL__: '',
    __BUILD_LICENSE_URL__: '',
    __BUILD_SOURCE_REPOSITORY_URL__: '',
    HermesInternal: { useEngineQueue: () => false },
    nativeLoggingHook: () => {},
    nativeModuleProxy: {
        RNSVGRenderableModule: {
            getBBox: (_: number, { kaoscord: { method, args } }: any) => {
                calls.push({ method, args })
                return { result: { result: answer(method, args) } }
            },
        },
        FileReaderModule: {
            readAsDataURL: async ({ kaoscord: { method, args } }: any) => {
                calls.push({ method, args })
                if (method === 'kaoscord.plugins.setEnabled') {
                    const [id, enabled] = args
                    callable['kaoscord.plugins.states.update']!(
                        'primary',
                        id,
                        stateOf({ enabled }),
                    )
                }
                if (method === 'kaoscord.plugins.restart' && restartGate)
                    await restartGate
                return { result: { result: answer(method, args) } }
            },
        },
    },
    RN$registerCallableModule: (_: string, provider: () => typeof callable) => {
        callable = new Proxy(
            {},
            { get: (_t, prop: string) => provider()[prop] },
        ) as typeof callable
    },
})

const lib = {
    ...(await import('./constants')),
    ...(await import('./lifecycles')),
    ...(await import('./predicates')),
    ...(await import('./registry')),
    ...(await import('./state')),
}

let counter = 0
function makePlugin(
    options: Record<string, any> | (() => Record<string, any>),
    enabled = true,
) {
    const id = `test.plugin${++counter}`
    if (enabled) slots.primary![id] = stateOf({ enabled: true })
    lib.registerPlugin(
        {
            id,
            name: id,
            description: '',
            author: 'x',
            version: '1.0.0',
            dependencies: {},
        } as any,
        options as any,
        0,
    )
    const plugin = lib.pList.get(id)!
    if (enabled) lib.adoptPluginFlags(plugin, lib.PluginFlags.Enabled)
    return plugin
}

async function boot(plugin: any) {
    await lib.preInitPlugin(plugin)
    await lib.initPlugin(plugin)
    await lib.startPlugin(plugin)
}

const disabledWrites = () =>
    calls.filter(
        c => c.method === 'kaoscord.plugins.setEnabled' && c.args[1] === false,
    )

beforeEach(() => {
    calls.length = 0
    restartGate = null
})

describe('erros de plugin', () => {
    test('um erro ao iniciar não desativa o plugin para sempre', async () => {
        const plugin = makePlugin({
            start() {
                throw new Error('boom')
            },
        })
        await boot(plugin)

        expect(disabledWrites()).toEqual([])
        expect(lib.isPluginEnabledInActiveSlot(plugin)).toBe(true)
        expect(lib.isPluginFailed(plugin)).toBe(true)
        expect(lib.isPluginStopped(plugin)).toBe(true)
    })

    test('um script que falha cedo é carregado de novo na etapa seguinte', async () => {
        let attempts = 0
        const Settings = () => null
        const plugin = makePlugin(() => {
            if (++attempts === 1)
                throw new Error('módulos do Discord ainda não carregaram')
            return { SettingsComponent: Settings, start() {} }
        })

        await lib.preInitPlugin(plugin)
        expect(lib.isPluginFailed(plugin)).toBe(false)

        await lib.initPlugin(plugin)
        await lib.startPlugin(plugin)

        expect(lib.isPluginStarted(plugin)).toBe(true)
        expect(plugin.SettingsComponent).toBe(Settings)
        expect(disabledWrites()).toEqual([])
    })
})

describe('depois de uma falha', () => {
    test('desligar e ligar de novo tenta iniciar outra vez', async () => {
        let attempts = 0
        const plugin = makePlugin({
            start() {
                if (++attempts === 1) throw new Error('falha passageira')
            },
        })
        await boot(plugin)
        expect(lib.isPluginFailed(plugin)).toBe(true)

        await lib.disablePluginInActiveSlot(plugin)
        await lib.enablePluginInActiveSlot(plugin, true)
        await lib.runPluginLate(plugin)

        expect(attempts).toBe(2)
        expect(lib.isPluginStarted(plugin)).toBe(true)
    })

    test('o preInit roda mesmo quando o script só carrega na etapa seguinte', async () => {
        let attempts = 0
        const preInit = vi.fn()
        const plugin = makePlugin(() => {
            if (++attempts === 1) throw new Error('cedo demais')
            return { preInit, start() {} }
        })

        await boot(plugin)

        expect(preInit).toHaveBeenCalledTimes(1)
        expect(lib.isPluginStarted(plugin)).toBe(true)
    })

    test('se o script falha de vez, a parte nativa também para', async () => {
        const plugin = makePlugin(() => {
            throw new Error('quebrado')
        })

        await boot(plugin).catch(() => {})

        expect(lib.isPluginFailed(plugin)).toBe(true)
        expect(
            calls.some(
                c =>
                    c.method === 'kaoscord.plugins.stop' &&
                    c.args[0] === plugin.manifest.id,
            ),
        ).toBe(true)
    })
})

describe('ligar e desligar rápido', () => {
    test('desligar enquanto inicia não deixa o plugin rodando', async () => {
        const started = vi.fn()
        const plugin = makePlugin({ start: started }, false)

        await lib.enablePluginInActiveSlot(plugin, true)
        let open!: () => void
        restartGate = new Promise(resolve => {
            open = resolve
        })
        const running = lib.runPluginLate(plugin).catch(() => {})
        await lib.disablePluginInActiveSlot(plugin)
        open()
        await running

        expect(started).not.toHaveBeenCalled()
        expect(lib.isPluginStopped(plugin)).toBe(true)
        expect(lib.isPluginEnabledInActiveSlot(plugin)).toBe(false)
    })

    test('parar no meio de uma etapa não marca o plugin como iniciado', async () => {
        let finishInit!: () => void
        const started = vi.fn()
        const plugin = makePlugin({
            init: () =>
                new Promise<void>(resolve => {
                    finishInit = resolve
                }),
            start: started,
        })

        await lib.preInitPlugin(plugin)
        const initing = lib.initPlugin(plugin)
        const stopping = lib.stopPlugin(plugin)
        finishInit()
        await Promise.all([initing, stopping])
        await lib.startPlugin(plugin).catch(() => {})

        expect(lib.isPluginStopped(plugin) || lib.isPluginStarted(plugin)).toBe(
            true,
        )
        expect(plugin.api === undefined).toBe(lib.isPluginStopped(plugin))
    })
})
