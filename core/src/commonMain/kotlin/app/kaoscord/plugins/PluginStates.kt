package app.kaoscord.plugins

import app.kaoscord.core.*
import kotlinx.coroutines.flow.MutableStateFlow
import okio.BufferedSource
import okio.IOException
import okio.Path
import kotlin.concurrent.Volatile

enum class PluginFlags(val bit: Int = 0, val jsName: String, val persistAfterDisable: Boolean = false) {
    ENABLED(1 shl 0, "enabled"),

    REQUIRED_BY_USER(1 shl 1, "requiredByUser"),

    PENDING_RELOAD(jsName = "pendingReload", persistAfterDisable = true),

    STARTED_LATE(jsName = "startedLate"),
}

fun pluginFlagsFromBitmask(mask: Int): Set<PluginFlags> =
    PluginFlags.entries.filterTo(LinkedHashSet()) { (mask and it.bit) != 0 }

fun Iterable<PluginFlags>.toBitmask(): Int {
    var m = 0
    for (f in this) m = m or f.bit
    return m
}

fun Set<PluginFlags>.toJSPayload(): Map<String, Boolean> {
    val map = PluginFlags.entries.associate { it.jsName to (it in this) }
    return map
}

fun pluginFlagsFromJSPayload(payload: Map<String, Any?>): Set<PluginFlags> {
    val set = PluginFlags.entries.filter { payload[it.jsName] == true }.toSet()
    return set
}

private val SLOT_ID_REGEX = Regex("[a-zA-Z0-9._-]+")

private val SLOT_SIDECAR_SUFFIXES = setOf("tmp", "bak", "corrupt")

fun isInternalSlotId(id: String) = id.startsWith(':')

fun requireValidSlotId(id: String) {
    if (isInternalSlotId(id)) return
    require(SLOT_ID_REGEX.matches(id) && ".." !in id && !id.startsWith(".")) {
        "Invalid slot ID: $id"
    }
}

class PluginStateSlot(
    val id: String,
    val persistent: Boolean,
    private val paths: PluginPaths?,
    private val file: Path?,
    initial: Map<String, Set<PluginFlags>> = emptyMap(),
    private val onChanged: () -> Unit = {},
) {
    private val lock = Lock()

    private val flows = HashMap<String, MutableStateFlow<Set<PluginFlags>>>()

    private val recorded = HashMap<String, Set<PluginFlags>>()

    init {
        for ((pluginId, flags) in initial) {
            flows[pluginId] = MutableStateFlow(flags)
            recorded[pluginId] = flags
        }
    }

    fun flagsOf(pluginId: String): MutableStateFlow<Set<PluginFlags>> = lock.withLock {
        flows.getOrPut(pluginId) { MutableStateFlow(entryFlags(pluginId) ?: emptySet()) }
    }

    fun entryFlags(pluginId: String): Set<PluginFlags>? = lock.withLock {
        if (pluginId in recorded) flows[pluginId]?.value else null
    }

    fun hasPlugin(pluginId: String): Boolean = lock.withLock { pluginId in recorded }

    fun isPluginEnabled(pluginId: String): Boolean = lock.withLock {
        PluginFlags.ENABLED in (entryFlags(pluginId) ?: return@withLock false)
    }

    fun write(pluginId: String, flags: Set<PluginFlags>): Boolean {
        val changed = lock.withLock {
            if (pluginId in recorded && recorded[pluginId] == flags) return@withLock false
            recorded[pluginId] = flags
            flows.getOrPut(pluginId) { MutableStateFlow(flags) }.value = flags
            true
        }
        if (!changed) return false
        onChanged()
        return true
    }

    fun remove(pluginId: String) {
        lock.withLock {
            recorded.remove(pluginId)
            flows.remove(pluginId)
        }
        onChanged()
    }

    fun snapshot(): Map<String, Set<PluginFlags>> = lock.withLock {
        recorded.keys.associateWith { flows[it]?.value ?: emptySet() }
    }

    fun save() {
        if (!persistent) return
        val target = file ?: return
        val fs = paths?.fs ?: return
        val entries = snapshot()

        try {
            fs.atomicWrite(target) { out ->
                out.writeInt(CURRENT_VERSION)
                out.writeInt(entries.size)
                for ((pluginId, flags) in entries) {
                    out.writeModifiedUtf8(pluginId)
                    out.writeInt(flags.toBitmask())
                }
            }
        } catch (t: Throwable) {
            throw IOException("Não foi possível salvar o estado dos plugins no slot '$id'", t)
        }
    }

    companion object {
        const val CURRENT_VERSION = 1

        fun load(id: String, paths: PluginPaths, file: Path, log: Logger, onChanged: () -> Unit): PluginStateSlot {
            val entries = readEntriesOrNull(paths, file, log) ?: emptyMap()
            return PluginStateSlot(id, true, paths, file, entries, onChanged)
        }

        private fun readEntriesOrNull(paths: PluginPaths, file: Path, log: Logger): Map<String, Set<PluginFlags>>? {
            val fs = paths.fs
            val size = fs.metadataOrNull(file)?.takeIf { it.isRegularFile }?.size ?: return null
            if (size <= 0L) return null

            try {
                return fs.read(file) {
                    when (val version = readInt()) {
                        1 -> readV1(this, log)
                        else -> throw UnsupportedPluginStatesVersionException(version)
                    }
                }
            } catch (e: UnsupportedPluginStatesVersionException) {
                log.e(e.message ?: "Unsupported plugin states version")
            } catch (e: Exception) {
                log.e("Plugin states corrupt: ${e.message}")
            }

            runCatching {
                fs.atomicMove(file, file.parent!! / "${file.name}.corrupt")
            }.onFailure {
                log.e("Failed to rename corrupt states file: ${it.message}")
                runCatching { fs.delete(file) }
            }

            return null
        }

        private fun readV1(source: BufferedSource, log: Logger): Map<String, Set<PluginFlags>> {
            val n = source.readInt()
            val entries = LinkedHashMap<String, Set<PluginFlags>>(n)
            repeat(n) {
                val pluginId = source.readModifiedUtf8()
                entries[pluginId] = pluginFlagsFromBitmask(source.readInt())
            }
            log.i("Loaded plugin states for ${entries.size} plugins")
            return entries
        }
    }
}

private class UnsupportedPluginStatesVersionException(version: Int) :
    Throwable("Unsupported plugin states version: $version")

object PluginStatesStore {
    const val PRIMARY_SLOT = "primary"

    const val DEFAULTS_SLOT = ":defaults"

    internal val log: Logger = logger("pluginStates")

    private val lock = Lock()

    private val slots = HashMap<String, PluginStateSlot>()

    @Volatile
    var activeSlotId: String = PRIMARY_SLOT
        private set

    @Volatile
    var oneShotSlotId: String? = null
        private set

    @Volatile
    var bootSlotId: String = PRIMARY_SLOT
        private set

    @Volatile
    private var loaded = false

    private val saveLock = Lock()

    private var batchDepth = 0

    val isDefaultsBoot: Boolean get() = bootSlotId == DEFAULTS_SLOT

    val active: PluginStateSlot get() = slots.getValue(activeSlotId)

    val boot: PluginStateSlot get() = slots.getValue(bootSlotId)

    fun slot(slotId: String): PluginStateSlot? = slots[slotId]

    private fun readSlotId(paths: PluginPaths, file: Path): String? =
        paths.fs.readUtf8OrNull(file)?.trim()?.takeIf { it.isNotEmpty() }

    fun ensureLoaded(paths: PluginPaths) {
        if (loaded) return
        lock.withLock {
            if (loaded) return@withLock
            paths.fs.createDirectories(paths.slots)

            activeSlotId = readSlotId(paths, paths.activeSlotFile)
                ?.takeIf { runCatching { requireValidSlotId(it) }.isSuccess }
                ?: PRIMARY_SLOT

            oneShotSlotId = readSlotId(paths, paths.nextSlotFile)?.also {
                runCatching { paths.fs.delete(paths.nextSlotFile) }
                log.i("Booting one-shot into slot '$it'")
            }

            bootSlotId = oneShotSlotId ?: activeSlotId

            slots[activeSlotId] = loadSlot(paths, activeSlotId)
            if (bootSlotId != activeSlotId) slots[bootSlotId] = loadSlot(paths, bootSlotId)

            loaded = true
        }
    }

    private fun makeInternalSlot(slotId: String) = when (slotId) {
        ":defaults" -> PluginStateSlot(slotId, persistent = false, paths = null, file = null)
        else -> throw IllegalArgumentException("No such internal slot: $slotId")
    }

    private fun loadSlot(paths: PluginPaths, slotId: String): PluginStateSlot = if (isInternalSlotId(slotId)) {
        makeInternalSlot(slotId)
    } else {
        PluginStateSlot.load(slotId, paths, paths.slots / slotId, log, ::writeNow)
    }

    fun persistentSlotIds(paths: PluginPaths): List<String> {
        val onDisk = paths.fs.listFileNames(paths.slots).filter {
            it.substringAfterLast('.', "") !in SLOT_SIDECAR_SUFFIXES &&
                runCatching { requireValidSlotId(it) }.isSuccess
        }
        return (listOf(PRIMARY_SLOT) + onDisk).distinct()
    }

    fun setActiveSlot(paths: PluginPaths, slotId: String, oneShot: Boolean) {
        requireValidSlotId(slotId)

        paths.fs.atomicWriteUtf8(if (oneShot) paths.nextSlotFile else paths.activeSlotFile, slotId)
    }

    fun removePluginFromAllSlots(paths: PluginPaths, pluginId: String) {
        ensureLoaded(paths)
        batchSave { for (slot in slots.values) slot.remove(pluginId) }

        for (slotId in persistentSlotIds(paths)) {
            if (slotId in slots) continue
            val file = paths.slots / slotId
            if (paths.fs.metadataOrNull(file)?.isRegularFile != true) continue

            val slot = PluginStateSlot.load(slotId, paths, file, log) {}
            if (!slot.hasPlugin(pluginId)) continue
            slot.remove(pluginId)
            runCatching { slot.save() }.onFailure {
                log.e("Failed to drop '$pluginId' from slot '$slotId': ${it.message}")
            }
        }
    }

    fun resetForTests() {
        lock.withLock {
            slots.clear()
            activeSlotId = PRIMARY_SLOT
            oneShotSlotId = null
            bootSlotId = PRIMARY_SLOT
            loaded = false
        }
    }

    fun writeNow() = saveLock.withLock {
        if (batchDepth > 0) return@withLock
        for (slot in slots.values.toList()) {
            if (!slot.persistent) continue
            try {
                slot.save()
            } catch (e: Exception) {
                log.e("Failed to save plugin states slot '${slot.id}': ${e.message}")
            }
        }
    }

    fun <T> batchSave(block: () -> T): T {
        saveLock.withLock { batchDepth++ }
        try {
            return block()
        } finally {
            saveLock.withLock { batchDepth-- }
            writeNow()
        }
    }

    fun toJSPayload(): Map<String, Map<String, Map<String, Boolean>>> = slots.mapValues { (_, slot) ->
        slot.snapshot().mapValues { it.value.toJSPayload() }
    }
}
