package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.plugins.PluginPaths
import app.kaoscord.plugins.PluginStatesStore
import okio.FileSystem
import okio.Path.Companion.toPath
import java.io.File

internal fun pluginPaths(dataDir: String) = PluginPaths(FileSystem.SYSTEM, dataDir.toPath())

internal fun externalPluginsRoot(dataDir: String): File = pluginPaths(dataDir).dist.toFile()

internal fun pluginStorageRoot(dataDir: String): File =
    pluginPaths(dataDir).storageFor(PluginStatesStore.activeSlotId).toFile()

internal fun pluginStorageDirsOfAllSlots(dataDir: String, pluginId: String): List<File> =
    pluginPaths(dataDir).storageDirsOfAllSlots(pluginId).map { it.toFile() }
