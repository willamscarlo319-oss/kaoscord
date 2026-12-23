package app.kaoscord.core

import okio.BufferedSink
import okio.BufferedSource
import okio.FileSystem
import okio.IOException
import okio.Path
import kotlin.random.Random

fun FileSystem.atomicWrite(target: Path, block: (BufferedSink) -> Unit) {
    val parent = target.parent ?: throw IOException("Cannot write to a filesystem root: $target")
    val tmp = parent / "${target.name}.${Random.nextLong().toULong().toString(16)}.tmp"

    createDirectories(parent)
    try {
        write(tmp, mustCreate = true) { block(this) }
        try {
            atomicMove(tmp, target)
        } catch (e: IOException) {
            if (!exists(target)) throw e
            delete(target)
            atomicMove(tmp, target)
        }
    } catch (t: Throwable) {
        runCatching { delete(tmp) }
        throw t
    }
}

fun FileSystem.atomicWriteUtf8(target: Path, text: String) = atomicWrite(target) { it.writeUtf8(text) }

fun FileSystem.readUtf8OrNull(path: Path): String? = runCatching { read(path) { readUtf8() } }.getOrNull()

fun <T> FileSystem.readOrNull(path: Path, block: (BufferedSource) -> T): T? {
    val size = runCatching { metadataOrNull(path)?.takeIf { it.isRegularFile }?.size }.getOrNull()
    if (size == null || size <= 0L) return null
    return runCatching { read(path) { block(this) } }.getOrNull()
}

fun FileSystem.listFileNames(dir: Path): List<String> =
    listOrNull(dir).orEmpty().filter { metadataOrNull(it)?.isRegularFile == true }.map { it.name }
