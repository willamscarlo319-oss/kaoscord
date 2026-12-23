package app.kaoscord.core

class Lock {
    private val handle: Any = newLockHandle()

    fun <T> withLock(block: () -> T): T = lockedBy(handle, block)
}

internal expect fun newLockHandle(): Any

internal expect fun <T> lockedBy(handle: Any, block: () -> T): T
