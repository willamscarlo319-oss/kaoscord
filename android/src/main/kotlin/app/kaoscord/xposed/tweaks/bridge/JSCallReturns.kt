package app.kaoscord.xposed.tweaks.bridge

import kotlinx.coroutines.CompletableDeferred

internal class JSCallReturns {
    private val pending = LinkedHashMap<Long, CompletableDeferred<Any?>>()
    private var nextId = 1L

    @Synchronized
    fun register(): Pair<Long, CompletableDeferred<Any?>> {
        val id = nextId++
        val deferred = CompletableDeferred<Any?>()
        pending[id] = deferred
        return id to deferred
    }

    @Synchronized
    fun forget(id: Long) {
        pending.remove(id)
    }

    fun complete(id: Long?, result: Any?, error: Any?) {
        val deferred = synchronized(this) {
            if (id != null) {
                pending.remove(id)
            } else {
                pending.keys.firstOrNull()?.let { pending.remove(it) }
            }
        } ?: return
        if (error != null) {
            deferred.completeExceptionally(Error("JS returned error: $error"))
        } else {
            deferred.complete(result)
        }
    }
}
