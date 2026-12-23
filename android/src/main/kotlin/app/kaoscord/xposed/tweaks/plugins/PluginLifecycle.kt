package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.Logger
import app.kaoscord.logger
import app.kaoscord.plugins.DependencyProblemPayload
import app.kaoscord.plugins.Plugin
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginFlags
import app.kaoscord.plugins.PluginScope
import app.kaoscord.plugins.PluginStatesStore
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.pluginLog
import app.kaoscord.xposed.ScopedDexFinder
import app.kaoscord.xposed.api.DexFinder
import app.kaoscord.xposed.api.HostScope
import app.kaoscord.xposed.api.callJSMethod
import app.kaoscord.xposed.runSuspendCatching
import app.kaoscord.xposed.tweaks.plugins.internal.InternalPluginFlags
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.withLock
import java.io.File

private inline val loaded get() = pluginRegistry.loaded

internal class LoadedPlugin(val plugin: Plugin, val scope: PluginScopeImpl, val persistJob: Job, val errorSyncJob: Job)

internal class PluginScopeImpl(tweakScope: HostScope, plugin: Plugin, val flags: MutableStateFlow<Set<PluginFlags>>) :
    PluginScope,
    HostScope by tweakScope {
    override val log: Logger = logger("plugin:${plugin.manifest.id}")
    override val manifest = plugin.manifest

    override val dexFinder: DexFinder = ScopedDexFinder("plugin:${manifest.id}@${manifest.version}:")

    override val pluginDir: File by lazy {
        File(externalPluginsRoot(appInfo.dataDir), manifest.id)
    }

    override val storageDir: File by lazy {
        pluginStorageRoot(appInfo.dataDir).resolve(manifest.id).apply {
            mkdirs()
            if (!isDirectory || !canWrite()) {
                throw PluginSystemError(
                    PluginErrorCodes.STORAGE_FAILED,
                    "Não é possível gravar na pasta de armazenamento do plugin: $this",
                )
            }
        }
    }

    override val errors = MutableSharedFlow<Throwable>(replay = 1000)

    override val enabled get() = PluginFlags.ENABLED in flags.value
    override val startedLate get() = PluginFlags.STARTED_LATE in flags.value

    override fun requireReload() {
        flags.value += PluginFlags.PENDING_RELOAD
    }

    override fun stop() {
        pluginJobScope.launch { pluginOperations.withLock { stopPlugin(manifest.id) } }
    }

    override fun disable() {
        pluginJobScope.launch { pluginOperations.withLock { disablePlugin(manifest.id) } }
    }
}

context(host: HostScope)
internal fun loadPlugin(factory: PluginFactory, late: Boolean = false): LoadedPlugin {
    val manifest = factory.manifest
    val graph = pluginRegistry.dependencies

    val chain = dependencyChainOf(manifest.id)

    val missing = graph.requiredDependencies(manifest.id) - chain
    if (missing.isNotEmpty()) {
        throw PluginSystemError(
            PluginErrorCodes.DEPENDENCY_MISSING,
            "O plugin '${manifest.id}' não pode ser iniciado porque dependências obrigatórias " +
                "não estão em execução: ${missing.joinToString()}",
        )
    }

    val plugin = factory.build(chain)
    val flags = PluginStatesStore.boot.flagsOf(manifest.id)

    if (
        PluginFlags.ENABLED !in flags.value &&
        (
            InternalPluginFlags.ESSENTIAL in factory.internalFlags ||
                InternalPluginFlags.ENABLED_BY_DEFAULT in factory.internalFlags
            )
    ) {
        flags.value += PluginFlags.ENABLED
    }

    if (late) flags.value += PluginFlags.STARTED_LATE

    val scope = PluginScopeImpl(host, plugin, flags)
    val bootSlot = PluginStatesStore.boot

    val persistJob = flags.drop(1).onEach { newFlags ->
        writeSlotFlags(bootSlot, manifest.id, newFlags)
    }.launchIn(pluginJobScope)

    val errorSyncJob = scope.errors.onEach {
        runSuspendCatching {
            scope.callJSMethod(PluginEvents.PLUGIN_ERRORED, listOf(manifest.id, scope.errorsJSPayload))
        }
    }.launchIn(pluginJobScope)

    try {
        plugin.start(scope)
    } catch (e: Throwable) {
        scope.errors.tryEmit(e)
        pluginLog.e("Plugin ${manifest.id} threw in start()", e)
    }

    val entry = LoadedPlugin(plugin, scope, persistJob, errorSyncJob)
    loaded[manifest.id] = entry
    pluginLog.i("Started plugin: ${manifest.id}")

    return entry
}

context(host: HostScope)
internal suspend fun stopPlugin(pluginId: String) {
    if (pluginId !in loaded) return

    if (!letJSStopPluginFirst(pluginId)) {
        for (dependentId in chainedDependentsOf(pluginId)) {
            pluginLog.i("Stopping $dependentId: it chained $pluginId, which is stopping")
            stopNativePlugin(dependentId)
        }
    }

    stopNativePlugin(pluginId)
}

private fun dependencyChainOf(pluginId: String): Set<String> =
    pluginRegistry.dependencies.satisfiedDependencies(pluginId).filterTo(mutableSetOf()) { it in loaded }

private fun chainedDependentsOf(pluginId: String): Set<String> {
    val found = mutableSetOf(pluginId)

    var changed = true
    while (changed) {
        changed = false
        for (id in loaded.keys) {
            if (id in found) continue
            if (pluginRegistry.factories[id]?.chainedDependencies.orEmpty().any { it in found }) {
                found += id
                changed = true
            }
        }
    }

    return found - pluginId
}

context(host: HostScope)
internal suspend fun stopNativePlugin(pluginId: String) {
    val entry = loaded.remove(pluginId) ?: return
    try {
        entry.plugin.stop(entry.scope)
    } catch (e: Throwable) {
        entry.scope.errors.tryEmit(e)
        pluginLog.e("Plugin $pluginId threw in stop()", e)
    }

    entry.persistJob.cancelAndJoin()
    entry.errorSyncJob.cancel()

    val latestFlags = entry.scope.flags.value.filter { it.persistAfterDisable || it.bit != 0 }.toSet()
    writeSlotFlags(PluginStatesStore.boot, pluginId, latestFlags)
}

context(host: HostScope)
internal suspend fun restartPlugin(pluginId: String) {
    val factory = pluginRegistry.factories[pluginId] ?: return
    if (!isPluginEnabled(pluginId, factory) && !PluginStatesStore.boot.isPluginEnabled(pluginId)) {
        throw PluginSystemError(
            PluginErrorCodes.NOT_ALLOWED,
            "O plugin '$pluginId' foi desativado antes de terminar de iniciar",
        )
    }

    if (factory.wouldRelink(dependencyChainOf(pluginId))) {
        for (dependentId in chainedDependentsOf(pluginId)) {
            pluginLog.i("Stopping $dependentId: $pluginId is relinking, which replaces the classes it chained")
            stopPlugin(dependentId)
        }
    }

    stopNativePlugin(pluginId)

    if (PluginFlags.PENDING_RELOAD in PluginStatesStore.boot.flagsOf(pluginId).value) {
        throw PluginSystemError(
            PluginErrorCodes.RELOAD_REQUIRED,
            "O plugin '$pluginId' não parou corretamente e só pode ser iniciado de novo depois de recarregar",
        )
    }

    val entry = try {
        loadPlugin(factory, late = true)
    } catch (e: Throwable) {
        throw PluginSystemError(
            PluginErrorCodes.LOAD_FAILED,
            e.message ?: "Não foi possível carregar o plugin '$pluginId'",
            e,
        )
    }
    pluginRegistry.bootErrors.remove(pluginId)

    writeSlotFlags(PluginStatesStore.boot, pluginId, entry.scope.flags.value)
}

context(host: HostScope)
internal suspend fun disablePlugin(pluginId: String) {
    if (isEssential(pluginId)) {
        throw PluginSystemError(
            PluginErrorCodes.NOT_ALLOWED,
            "O plugin $pluginId é essencial e não pode ser desativado",
        )
    }

    val dependents = pluginRegistry.knownDependencies.requiredDependents(pluginId)
    for (dependentId in dependents) {
        if (isEssential(dependentId)) {
            throw PluginSystemError(
                PluginErrorCodes.NOT_ALLOWED,
                "O plugin '$pluginId' é uma dependência de '$dependentId', que é essencial, " +
                    "então ele não pode ser desativado",
            )
        }
    }

    val toDisable = dependents + pluginId

    val written = PluginStatesStore.batchSave {
        toDisable.associateWith { id ->
            val currentFlags = loaded[id]?.scope?.flags?.value
                ?: PluginStatesStore.boot.entryFlags(id).orEmpty()
            val newFlags = currentFlags.filter { it.persistAfterDisable }.toSet()
            PluginStatesStore.active.write(id, newFlags)

            loaded[id]?.let { it.scope.flags.value = newFlags }
            newFlags
        }
    }

    for ((id, flags) in written) sendStateToJS(PluginStatesStore.active.id, id, flags)

    stopPlugin(pluginId)
}

internal fun pluginEnablementFlags(requiredByUser: Boolean) = buildSet {
    add(PluginFlags.ENABLED)
    if (requiredByUser) add(PluginFlags.REQUIRED_BY_USER)
}

context(host: HostScope)
internal suspend fun enablePlugin(pluginId: String, requiredByUser: Boolean) {
    val sessionOnly = PluginStatesStore.active.entryFlags(pluginId).orEmpty().filter { it.bit == 0 }
    writeActiveSlotFlags(pluginId, sessionOnly + pluginEnablementFlags(requiredByUser))
}

private fun isEssential(pluginId: String): Boolean =
    pluginRegistry.factories[pluginId]?.let { InternalPluginFlags.ESSENTIAL in it.internalFlags } ?: false

private fun isPluginEnabled(pluginId: String, factory: PluginFactory?): Boolean {
    loaded[pluginId]?.let { return PluginFlags.ENABLED in it.scope.flags.value }
    val active = PluginStatesStore.active
    if (active.isPluginEnabled(pluginId)) return true
    if (factory == null) return false
    return InternalPluginFlags.ESSENTIAL in factory.internalFlags ||
        (
            InternalPluginFlags.ENABLED_BY_DEFAULT in factory.internalFlags &&
                !active.hasPlugin(pluginId)
            )
}

context(host: HostScope)
internal suspend fun writeActiveSlotFlags(pluginId: String, flags: Iterable<PluginFlags>) {
    writeSlotFlags(PluginStatesStore.active, pluginId, flags.toSet())
}

internal fun clearBootSlotFlags(pluginId: String) = PluginStatesStore.boot.remove(pluginId)

internal fun unsatisfiedDependenciesMessage(pluginId: String, problems: List<DependencyProblemPayload>): String {
    val details = problems.joinToString(", ") { p ->
        val disabled = if (p.installed != null && !p.enabled) ", desativado" else ""
        "\"${p.id}\" (requer ${p.required}, instalado: ${p.installed ?: "nenhum"}$disabled)"
    }
    return "Não foi possível ativar o plugin \"$pluginId\": dependências não atendidas: $details"
}

internal fun PluginFactory.dependencyProblemsToJSPayload(
    factories: Map<String, PluginFactory>,
): List<DependencyProblemPayload> {
    val graph = pluginRegistry.dependencies
    val pluginId = manifest.id

    return manifest.dependencies.mapNotNull { (depId, dep) ->
        if (dep.optional) return@mapNotNull null

        val depFactory = factories[depId]
        val installed = depFactory?.manifest?.version
        val unsatisfied = graph.problem(pluginId, depId) != null
        val enabled = isPluginEnabled(depId, depFactory)

        if (!unsatisfied && enabled) return@mapNotNull null

        DependencyProblemPayload(
            id = depId,
            required = dep.version.toString(),
            installed = installed?.toString(),
            enabled = installed != null && enabled,
        )
    }
}
