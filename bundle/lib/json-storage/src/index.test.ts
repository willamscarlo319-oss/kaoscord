import { beforeEach, describe, expect, it, vi } from 'vitest'

const files = new Map<string, string>()
let failRead = false

vi.mock('@kaoscord/modules/native/fs', () => ({
    getConstants: () => ({ data: '/data' }),
    exists: async (path: string) => files.has(path),
    readFile: async (path: string) => {
        if (failRead) throw new Error('sem acesso')
        return files.get(path)
    },
    rm: async (path: string) => files.delete(path),
    writeFile: async (path: string, contents: string) => {
        files.set(path, contents)
    },
}))
vi.mock('@kaoscord/plugins/constants', () => ({
    pluginStorageDirFor: (id: string) => `/data/${id}`,
}))

const { getJsonStorage } = await import('./index')

const open = () =>
    getJsonStorage<{ sessions: Record<string, string>; extra?: number }>(
        '/data/a.json',
        { default: { sessions: {} } },
    )

beforeEach(() => {
    files.clear()
    failRead = false
    vi.stubGlobal('nativeLoggingHook', () => {})
})

describe('JsonStorage', () => {
    it.each(['', '{"sessions":{"a"', 'null', '[]', '3'])(
        'arquivo estragado (%j) volta ao padrão',
        async contents => {
            files.set('/data/a.json', contents)
            const storage = open()
            expect(await storage.get()).toEqual({ sessions: {} })
            expect(storage.loaded).toBe(true)
            expect(JSON.parse(files.get('/data/a.json')!)).toEqual({
                sessions: {},
            })
        },
    )

    it('dá para gravar depois de um arquivo estragado', async () => {
        files.set('/data/a.json', '')
        const storage = open()
        await storage.set({ extra: 2 })
        expect(JSON.parse(files.get('/data/a.json')!)).toEqual({
            sessions: {},
            extra: 2,
        })
    })

    it('falha de leitura usa o padrão sem apagar o arquivo', async () => {
        files.set('/data/a.json', '{"sessions":{"a":"b"}}')
        failRead = true
        expect(await open().get()).toEqual({ sessions: {} })
        expect(files.get('/data/a.json')).toBe('{"sessions":{"a":"b"}}')
    })

    it('arquivo bom é lido como está', async () => {
        files.set('/data/a.json', '{"sessions":{"a":"b"}}')
        expect(await open().get()).toEqual({ sessions: { a: 'b' } })
    })
})
