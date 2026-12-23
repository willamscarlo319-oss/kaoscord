type Handler = (payload: any) => unknown

interface Subscribable {
    subscribe(type: string, handler: Handler): void
    unsubscribe(type: string, handler: Handler): void
}

export function guardDispatcher<T extends Subscribable>(
    dispatcher: T,
    report: (type: string, error: unknown) => void,
): T {
    const guards = new Map<string, WeakMap<Handler, Handler>>()

    function guardOf(type: string, handler: Handler) {
        let handlers = guards.get(type)
        if (!handlers) guards.set(type, (handlers = new WeakMap()))

        let guard = handlers.get(handler)
        if (!guard) {
            guard = payload => {
                try {
                    const result = handler(payload) as
                        | PromiseLike<unknown>
                        | undefined
                    if (typeof result?.then === 'function')
                        result.then(undefined, error => report(type, error))
                } catch (error) {
                    report(type, error)
                }
            }
            handlers.set(handler, guard)
        }
        return guard
    }

    const subscribe = (type: string, handler: Handler) =>
        dispatcher.subscribe(type, guardOf(type, handler))
    const unsubscribe = (type: string, handler: Handler) =>
        dispatcher.unsubscribe(type, guardOf(type, handler))

    return new Proxy(dispatcher, {
        get(target, key) {
            if (key === 'subscribe') return subscribe
            if (key === 'unsubscribe') return unsubscribe
            return Reflect.get(target, key)
        },
        set: (target, key, value) => Reflect.set(target, key, value),
    })
}
