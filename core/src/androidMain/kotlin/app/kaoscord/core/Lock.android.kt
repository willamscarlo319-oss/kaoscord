package app.kaoscord.core

internal actual fun newLockHandle(): Any = Any()

internal actual fun <T> lockedBy(handle: Any, block: () -> T): T = synchronized(handle, block)
