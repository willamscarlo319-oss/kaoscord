package app.kaoscord.plugins.external

import app.kaoscord.core.KaosCordJson
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginPaths
import app.kaoscord.plugins.PluginSystemError
import okio.Buffer
import okio.BufferedSink
import okio.FileSystem
import okio.Path
import okio.Path.Companion.toPath
import okio.Source
import okio.buffer
import okio.openZip

const val MAX_EXTRACTED_ZIP_BYTES: Long = 1L shl 30

private const val COPY_CHUNK = 8 * 1024L

class StagedPlugin(val dir: Path, val manifest: ExternalManifest)

fun stagePluginZip(paths: PluginPaths, tmpName: String, writeZip: (BufferedSink) -> Unit): StagedPlugin {
    val fs = paths.fs
    fs.createDirectories(paths.dist)

    val tmp = paths.dist / tmpName
    fs.deleteRecursively(tmp, mustExist = false)
    fs.createDirectories(tmp)

    val spool = paths.dist / "$tmpName.zip"

    try {
        fs.write(spool) { writeZip(this) }

        val zip = try {
            fs.openZip(spool)
        } catch (e: Throwable) {
            throw PluginSystemError(
                PluginErrorCodes.INSTALL_INVALID_ZIP,
                "Não foi possível ler o ZIP: ${e.message}",
                e,
            )
        }

        val manifestEntry = "/$MANIFEST_FILE".toPath()
        if (zip.metadataOrNull(manifestEntry)?.isRegularFile != true) {
            throw PluginSystemError(
                PluginErrorCodes.INSTALL_INVALID_ZIP,
                "Este ZIP não é um plugin do KaosCord: falta o $MANIFEST_FILE",
            )
        }

        val manifest = try {
            KaosCordJson.decodeFromString(
                ExternalManifest.serializer(),
                zip.read(manifestEntry) { readUtf8() },
            ).also { it.validate() }
        } catch (e: PluginSystemError) {
            throw e
        } catch (e: Throwable) {
            throw PluginSystemError(PluginErrorCodes.MANIFEST_INVALID, "$MANIFEST_FILE inválido: ${e.message}", e)
        }

        extractInto(zip, tmp, fs)

        return StagedPlugin(tmp, manifest)
    } catch (e: Throwable) {
        fs.deleteRecursively(tmp, mustExist = false)
        throw e
    } finally {
        runCatching { fs.delete(spool, mustExist = false) }
    }
}

private fun extractInto(zip: FileSystem, tmp: Path, fs: FileSystem) {
    var budget = MAX_EXTRACTED_ZIP_BYTES

    for (entry in zip.listRecursively("/".toPath())) {
        val relative = entry.toString().trimStart('/')
        if (relative.isEmpty()) continue

        val out = (tmp / relative).normalized()
        if (!out.toString().startsWith("$tmp${Path.DIRECTORY_SEPARATOR}")) {
            throw PluginSystemError(
                PluginErrorCodes.INSTALL_INVALID_ZIP,
                "Um item do ZIP sai da pasta de instalação: $relative",
            )
        }

        if (zip.metadataOrNull(entry)?.isDirectory == true) {
            fs.createDirectories(out)
            continue
        }

        out.parent?.let { fs.createDirectories(it) }
        val source = zip.source(entry)
        try {
            val sink = fs.sink(out).buffer()
            try {
                budget -= sink.writeCapped(source, budget)
            } finally {
                sink.close()
            }
        } finally {
            source.close()
        }
    }
}

private fun BufferedSink.writeCapped(source: Source, budget: Long): Long {
    val buffer = Buffer()
    var total = 0L

    while (true) {
        val read = source.read(buffer, COPY_CHUNK)
        if (read == -1L) break

        total += read
        if (total > budget) {
            buffer.clear()
            throw PluginSystemError(
                PluginErrorCodes.INSTALL_INVALID_ZIP,
                "O ZIP do plugin passa do limite de $MAX_EXTRACTED_ZIP_BYTES bytes ao ser extraído",
            )
        }

        writeAll(buffer)
    }

    return total
}

fun applyStagedPlugin(paths: PluginPaths, staged: StagedPlugin): Path {
    val dest = paths.dist / staged.manifest.id
    paths.fs.deleteRecursively(dest, mustExist = false)
    paths.fs.atomicMove(staged.dir, dest)
    return dest
}

fun discardStagedPlugin(paths: PluginPaths, staged: StagedPlugin) {
    runCatching { paths.fs.deleteRecursively(staged.dir, mustExist = false) }
}
