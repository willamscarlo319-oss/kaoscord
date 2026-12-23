package app.kaoscord.xposed

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive

suspend fun Throwable.rethrowIfCancelled() {
    if (this is CancellationException) currentCoroutineContext().ensureActive()
}

suspend inline fun <R> runSuspendCatching(block: () -> R): Result<R> =
    runCatching(block).onFailure { it.rethrowIfCancelled() }
