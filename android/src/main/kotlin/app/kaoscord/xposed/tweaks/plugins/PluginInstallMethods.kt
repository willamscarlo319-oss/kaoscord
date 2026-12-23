package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.core.toNative
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginFlags
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.external.validatedPluginIcon
import app.kaoscord.plugins.pluginLog
import app.kaoscord.plugins.repos.InstallPlan
import app.kaoscord.plugins.repos.PlanTarget
import app.kaoscord.plugins.repos.PluginSource
import app.kaoscord.plugins.repos.REPO_CHANNEL_LATEST
import app.kaoscord.plugins.repos.RepoInstallAction
import app.kaoscord.plugins.repos.RepoStore
import app.kaoscord.plugins.repos.ResolveRequest
import app.kaoscord.plugins.repos.SourcesStore
import app.kaoscord.plugins.repos.findUpdates
import app.kaoscord.plugins.repos.parseRepoInstallAction
import app.kaoscord.plugins.repos.repoInstallMutex
import app.kaoscord.plugins.repos.resolveInstall
import app.kaoscord.plugins.toJSPayload
import app.kaoscord.plugins.toPluginError
import app.kaoscord.xposed.api.HostScope
import app.kaoscord.xposed.api.callJSMethod
import app.kaoscord.xposed.runSuspendCatching
import app.kaoscord.xposed.tweak
import app.kaoscord.xposed.tweaks.plugins.external.InstallResult
import app.kaoscord.xposed.tweaks.plugins.external.confirmPluginInstall
import app.kaoscord.xposed.tweaks.plugins.external.promptInstallPlugin
import app.kaoscord.xposed.tweaks.plugins.internal.InternalPluginFlags
import app.kaoscord.xposed.tweaks.plugins.repos.*
import kotlinx.coroutines.sync.withLock

val pluginInstallMethods by tweak {
    pluginSystemMethod("kaoscord.plugins.installFile") {
        SourcesStore.ensureLoaded(pluginPaths(appInfo.dataDir))
        promptInstallPlugin(
            installedVersion = { id -> pluginRegistry.factories[id]?.manifest?.version },
            requireInstallable = ::requireReplaceable,
        ) { result ->
            result.fold(
                onSuccess = { prompt ->
                    emitPluginEvent(
                        PluginEvents.PLUGIN_INSTALL_FILE_READY,
                        mapOf(
                            "token" to prompt.token,
                            "manifest" to mapOf(
                                "id" to prompt.manifest.id,
                                "name" to prompt.manifest.name,
                                "description" to prompt.manifest.description,
                                "author" to prompt.manifest.author,
                                "version" to prompt.manifest.version,
                                "icon" to prompt.manifest.icon?.let(::validatedPluginIcon),
                            ),
                            "replaces" to prompt.replaces?.toString(),
                        ),
                    )
                },
                onFailure = { e ->
                    emitPluginEvent(
                        PluginEvents.PLUGIN_INSTALL_RESULT,
                        mapOf("error" to e.toPluginError(PluginErrorCodes.INSTALL_FAILED).toJSPayload()),
                    )
                },
            )
        }
        null
    }

    pluginSystemAsyncMethod("kaoscord.plugins.confirmInstallFile") { args ->
        val token = args.getOrNull(0) as? String
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Era esperado um token de instalação")
        val accepted = args.getOrNull(1) as? Boolean ?: false

        val outcome = confirmPluginInstall(
            token,
            accepted,
            appInfo.dataDir,
            pluginRegistry.installedManifests(),
        ) { it in pluginRegistry.factories }

        val result = when (outcome) {
            null -> "cancelled"
            is InstallResult.New -> "installed"
            is InstallResult.Updated -> "pending"
        }
        outcome?.let { handleInstallResult(it) }
        if (outcome != null) emitDependencyGraphUpdate()
        result
    }

    pluginSystemAsyncMethod("kaoscord.plugins.planInstall") { args ->
        val id = args.getOrNull(0) as? String
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Era esperado um ID de plugin")
        val options = args.getOrNull(1)?.let {
            it as? Map<*, *> ?: throw PluginSystemError(
                PluginErrorCodes.INVALID_ARGUMENT,
                "Eram esperadas opções do plano ou null",
            )
        }

        val targets = (options?.get("targets") as? Map<*, *>).orEmpty().entries.associate { (key, value) ->
            val target = value as? Map<*, *>
                ?: throw PluginSystemError(
                    PluginErrorCodes.INVALID_ARGUMENT,
                    "Era esperado um objeto de destino para '$key'",
                )
            key as String to PlanTarget(
                repo = target["repo"] as? String,
                version = target["version"] as? String,
                channel = target["channel"] as? String,
                compatible = target["compatible"] == true,
            )
        }
        val filteredRepos = (options?.get("repos") as? List<*>)?.map {
            it as? String
                ?: throw PluginSystemError(
                    PluginErrorCodes.INVALID_ARGUMENT,
                    "Era esperada uma lista de URLs de repositórios",
                )
        }

        RepoStore.ensureLoaded(pluginPaths(appInfo.dataDir))
        SourcesStore.ensureLoaded(pluginPaths(appInfo.dataDir))

        val repos =
            RepoStore.list().filter { it.enabled && (filteredRepos?.contains(it.url) ?: true) }.mapNotNull { repo ->
                RepoStore.cachedIndex(repo.url)?.let { repo.url to it }
            }

        val plan = resolveInstall(
            ResolveRequest(id, targets, skipMissingOptionals = options?.get("skipMissingOptionals") == true),
            repos,
            pluginRegistry.installedVersions(),
            SourcesStore.all(),
            pluginRegistry.installedDependencies(),
        )

        for (action in plan.actions) requireReplaceable(action.id)

        mapOf(
            "actions" to plan.actions.map { action ->
                mapOf(
                    "id" to action.id,
                    "version" to action.version.toString(),
                    "url" to action.url,
                    "sha256" to action.sha256,
                    "size" to action.size,
                    "repo" to action.repo,
                    "channel" to action.channel,
                    "hold" to action.hold,
                    "replaces" to action.replaces?.toString(),
                    "channelVersion" to action.channelVersion?.toString(),
                    "dependents" to action.dependents.map { (dependent, how) ->
                        mapOf("id" to dependent, "optional" to how.optional, "range" to how.range.toString())
                    },
                    "candidates" to action.candidates.mapValues { (_, versions) ->
                        versions.mapValues { (_, candidate) -> mapOf("breaks" to candidate.breaks) }
                    },
                )
            },
            "warnings" to plan.warnings.map { it.toJson().toNative() },
        )
    }

    pluginSystemAsyncMethod("kaoscord.plugins.install") { args ->
        val planMap = args.firstOrNull() as? Map<*, *>
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Era esperado um plano de instalação")
        val actions = (planMap["actions"] as? List<*>).orEmpty().map(::parseRepoInstallAction)

        RepoStore.ensureLoaded(pluginPaths(appInfo.dataDir))
        SourcesStore.ensureLoaded(pluginPaths(appInfo.dataDir))

        for (action in actions) requireReplaceable(action.id)

        repoInstallMutex.withLock {
            val todo = mutableListOf<RepoInstallAction>()
            val skipped = mutableListOf<String>()
            for (action in actions) {
                val source = SourcesStore[action.id]
                val onDisk = pluginRegistry.pendingUpdates[action.id]
                    ?: pluginRegistry.factories[action.id]?.manifest?.version

                if (onDisk != action.version || source?.hash != action.sha256) {
                    todo += action
                    continue
                }

                val moved = source.repo != action.repo || source.channel != action.channel ||
                    (action.hold != null && source.held != action.hold)
                if (moved) {
                    runCatching {
                        SourcesStore.record(action.id, action.repo, action.channel, action.sha256, action.hold)
                    }.onFailure { pluginLog.e("Failed to record plugin source for ${action.id}", it) }
                }
                skipped += action.id
            }

            val result = executeInstallPlan(
                todo,
                appInfo.dataDir,
                pluginRegistry.installedManifests(),
                isUpdate = { it in pluginRegistry.factories },
                isPendingReload = { id ->
                    pluginRegistry.loaded[id]?.let { PluginFlags.PENDING_RELOAD in it.scope.flags.value } ?: false ||
                        id in pluginRegistry.pendingUpdates
                },
                onProgress = { p ->
                    emitPluginEvent(
                        PluginEvents.DOWNLOAD_PROGRESS,
                        mapOf(
                            "id" to p.action.id,
                            "version" to p.action.version.toString(),
                            "repo" to p.action.repo,
                            "received" to p.received,
                            "total" to p.action.size,
                            "index" to p.index,
                            "count" to p.count,
                        ),
                    )
                },
            )

            for (factory in result.fresh) {
                pluginRegistry.add(factory)
                clearBootSlotFlags(factory.manifest.id)
                runSuspendCatching {
                    callJSMethod(
                        PluginEvents.PLUGIN_INSTALL_RESULT,
                        listOf(
                            mapOf(
                                "error" to false,
                                "plugin" to factory.toJSPayload(source = SourcesStore[factory.manifest.id]),
                            ),
                        ),
                    )
                }.onFailure { pluginLog.e("Failed to notify JS of plugin install", it) }
            }

            for (action in result.pending) {
                pluginRegistry.pendingUpdates[action.id] = action.version
                runSuspendCatching {
                    callJSMethod(
                        PluginEvents.PLUGIN_UPDATED,
                        listOf(mapOf("id" to action.id, "version" to action.version.toString())),
                    )
                }.onFailure { pluginLog.e("Failed to notify JS of pending update", it) }
            }

            if (result.fresh.isNotEmpty() || result.pending.isNotEmpty()) emitDependencyGraphUpdate()

            mapOf(
                "installed" to result.fresh.map { it.manifest.id },
                "pending" to result.pending.map { it.id },
                "skipped" to skipped,
            )
        }
    }

    pluginSystemAsyncMethod("kaoscord.plugins.listUpdates") { _ ->
        RepoStore.ensureLoaded(pluginPaths(appInfo.dataDir))
        SourcesStore.ensureLoaded(pluginPaths(appInfo.dataDir))

        val repos = RepoStore.list().filter { it.enabled }.mapNotNull { repo ->
            RepoStore.cachedIndex(repo.url)?.let { repo.url to it }
        }

        findUpdates(
            repos,
            pluginRegistry.installedVersions(),
            pluginRegistry.pendingUpdates,
            SourcesStore.all(),
            pluginRegistry.installedDependencies(),
        ).map { update ->
            mapOf(
                "id" to update.id,
                "installed" to update.installed.toString(),
                "available" to update.available.toString(),
                "channel" to update.channel,
                "channelVersion" to update.channelVersion?.toString(),
                "repo" to update.repo,
                "size" to update.size,
                "includes" to update.includes.map { action ->
                    mapOf(
                        "id" to action.id,
                        "version" to action.version.toString(),
                        "replaces" to action.replaces?.toString(),
                        "size" to action.size,
                    )
                },
                "warnings" to update.warnings.map { it.toJson().toNative() },
                "blocker" to update.blocker?.toJson()?.toNative(),
            )
        }
    }
}

private fun requireReplaceable(id: String) {
    val factory = pluginRegistry.factories[id] ?: return
    if (InternalPluginFlags.INTERNAL in factory.internalFlags && SourcesStore[id] == null) {
        throw PluginSystemError(
            PluginErrorCodes.NOT_ALLOWED,
            "O plugin $id é integrado ao KaosCord e não pode ser substituído",
        )
    }
}

context(host: HostScope)
private fun handleInstallResult(result: InstallResult) {
    when (result) {
        is InstallResult.New -> {
            val factory = result.factory
            pluginRegistry.add(factory)
            clearBootSlotFlags(factory.manifest.id)
            val source = PluginSource(repo = null)
            runCatching { SourcesStore.set(factory.manifest.id, source) }
                .onFailure { pluginLog.e("Failed to record plugin source", it) }

            emitPluginEvent(
                PluginEvents.PLUGIN_INSTALL_RESULT,
                mapOf("error" to false, "plugin" to factory.toJSPayload(source = source)),
            )
        }

        is InstallResult.Updated -> {
            pluginRegistry.pendingUpdates[result.manifest.id] = result.version
            runCatching { SourcesStore.set(result.manifest.id, PluginSource(repo = null, hash = null)) }
                .onFailure { pluginLog.e("Failed to record plugin source", it) }

            emitPluginEvent(
                PluginEvents.PLUGIN_UPDATED,
                mapOf("id" to result.manifest.id, "version" to result.manifest.version),
            )
        }
    }
}
