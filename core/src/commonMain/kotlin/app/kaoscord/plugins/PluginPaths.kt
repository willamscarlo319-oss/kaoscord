package app.kaoscord.plugins

import okio.FileSystem
import okio.Path

class PluginPaths(val fs: FileSystem, val dataDir: Path, rootOverride: Path? = null) {
    val root: Path = rootOverride ?: dataDir / "files" / "kaoscord" / "plugins"

    val dist: Path = root / "dist"

    val storage: Path = root / "storage"

    val states: Path = root / "states"
    val slots: Path = states / "slots"

    val activeSlotFile: Path = states / "active"

    val nextSlotFile: Path = states / "next"

    val repos: Path = root / "repos"

    fun storageFor(slotId: String): Path = storage / slotId

    fun storageDirsOfAllSlots(pluginId: String): List<Path> = fs.listOrNull(storage).orEmpty()
        .filter { fs.metadataOrNull(it)?.isDirectory == true }
        .map { it / pluginId }
}
