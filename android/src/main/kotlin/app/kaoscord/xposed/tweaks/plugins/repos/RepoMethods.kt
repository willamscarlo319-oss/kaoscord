package app.kaoscord.xposed.tweaks.plugins.repos

import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.PluginSystemError
import app.kaoscord.plugins.Version
import app.kaoscord.plugins.repos.INTERNAL_REPO_URL
import app.kaoscord.plugins.repos.REPO_CHANNEL_LATEST
import app.kaoscord.plugins.repos.RepoStore
import app.kaoscord.plugins.repos.SourcesStore
import app.kaoscord.plugins.repos.UserRepo
import app.kaoscord.xposed.tweak
import app.kaoscord.xposed.tweaks.plugins.*
import app.kaoscord.xposed.tweaks.plugins.internal.internalPlugins

internal sealed class RepoState(val value: String) {
    object Ready : RepoState("ready")

    object Refreshing : RepoState("refreshing")

    class Error(val errorMessage: String) : RepoState("error")
}

val pluginRepos by tweak {
    val dataDir = appInfo.dataDir
    RepoStore.ensureLoaded(pluginPaths(dataDir))
    SourcesStore.ensureLoaded(pluginPaths(dataDir))

    fun emitRepoState(url: String, state: RepoState) = emitPluginEvent(
        PluginEvents.REPO_STATE_UPDATE,
        buildMap {
            put("url", url)
            put("state", state.value)
            (state as? RepoState.Error)?.let { put("error", it.errorMessage) }
        },
    )

    pluginSystemAsyncMethod("kaoscord.plugins.repos.list") {
        buildList {
            add(internalRepoJSPayload())
            for ((url, enabled) in RepoStore.list()) {
                val index = RepoStore.cachedIndex(url)
                add(
                    mapOf(
                        "url" to url,
                        "enabled" to enabled,
                        "internal" to false,
                        "name" to index?.name,
                        "description" to index?.description,
                        "icon" to index?.icon,
                    ),
                )
            }
        }
    }

    pluginSystemAsyncMethod("kaoscord.plugins.repos.set") { args ->
        val config = args.firstOrNull() as? List<*>
            ?: throw PluginSystemError(
                PluginErrorCodes.INVALID_ARGUMENT,
                "Era esperada uma lista de configuração com { url, enabled }",
            )

        val entries = config.map { entry ->
            val map = entry as? Map<*, *>
                ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Eram esperados objetos { url, enabled }")
            val url = map["url"] as? String
                ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Falta 'url' na entrada do repositório")
            val enabled = map["enabled"] as? Boolean ?: true
            UserRepo(url = url, enabled = enabled)
        }

        RepoStore.set(entries)
        null
    }

    pluginSystemAsyncMethod("kaoscord.plugins.repos.refresh") { args ->
        val url = args.firstOrNull() as? String
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Expected a repository URL")
        if (url == INTERNAL_REPO_URL) {
            throw PluginSystemError(
                PluginErrorCodes.NOT_ALLOWED,
                "O repositório interno não pode ser atualizado",
            )
        }

        emitRepoState(url, RepoState.Refreshing)
        val index = try {
            refreshRepo(url)
        } catch (e: Throwable) {
            emitRepoState(url, RepoState.Error(e.message ?: "Não foi possível atualizar o repositório"))
            throw e
        }
        emitRepoState(url, RepoState.Ready)

        val repo = RepoStore.list().first { it.url == url }
        mapOf(
            "url" to url,
            "enabled" to repo.enabled,
            "internal" to false,
            "name" to index.name,
            "description" to index.description,
            "icon" to index.icon,
        )
    }

    pluginSystemAsyncMethod("kaoscord.plugins.repos.listPlugins") { args ->
        val url = args.firstOrNull() as? String
            ?: throw PluginSystemError(PluginErrorCodes.INVALID_ARGUMENT, "Expected a repository URL")

        if (url == INTERNAL_REPO_URL) return@pluginSystemAsyncMethod internalRepoPluginsJSPayload()

        if (RepoStore.list().none { it.url == url }) {
            throw PluginSystemError(
                PluginErrorCodes.NOT_FOUND,
                "Repositório desconhecido: '$url'",
            )
        }
        val index = RepoStore.cachedIndex(url)
            ?: throw PluginSystemError(
                PluginErrorCodes.NOT_FOUND,
                "Não há índice salvo para '$url'; atualize o repositório primeiro",
            )

        index.plugins.map { (id, plugin) ->
            mapOf(
                "id" to id,
                "name" to plugin.name,
                "description" to plugin.description,
                "author" to plugin.author,
                "contributors" to plugin.contributors,
                "icon" to plugin.icon,
                "i18n" to plugin.i18n.mapValues { (_, text) ->
                    mapOf("name" to text.name, "description" to text.description)
                },
                "library" to plugin.library,
                "channels" to plugin.channels,
                "order" to plugin.versions.keys.newestFirst(),
                "versions" to plugin.versions.mapValues { (_, v) ->
                    mapOf(
                        "url" to v.url,
                        "sha256" to v.sha256,
                        "size" to v.size,
                        "dependencies" to v.dependencies.mapValues { (_, dep) ->
                            mapOf(
                                "version" to (dep.version ?: "*"),
                                "optional" to dep.optional,
                            )
                        },
                    )
                },
            )
        }
    }
}

private fun Collection<String>.newestFirst(): List<String> =
    sortedWith(compareByDescending(nullsFirst()) { runCatching { Version.parse(it) }.getOrNull() })

internal fun internalRepoJSPayload(): Map<String, Any?> = mapOf(
    "url" to INTERNAL_REPO_URL,
    "enabled" to true,
    "internal" to true,
    "name" to "KaosCord",
    "description" to "Plugins integrados ao KaosCord.",
    "icon" to null,
)

internal fun internalRepoPluginsJSPayload(): List<Map<String, Any?>> {
    fun entry(manifest: PluginManifest): Map<String, Any?> {
        val version = manifest.version.toString()
        return mapOf(
            "id" to manifest.id,
            "name" to manifest.name,
            "description" to manifest.description,
            "author" to manifest.author,
            "contributors" to manifest.contributors,
            "icon" to manifest.icon,
            "channels" to mapOf(REPO_CHANNEL_LATEST to version),
            "order" to listOf(version),
            "versions" to mapOf(
                version to mapOf(
                    "url" to null,
                    "sha256" to null,
                    "size" to 0,
                    "dependencies" to manifest.dependencies.mapValues { (_, dep) ->
                        mapOf(
                            "version" to dep.version.toString(),
                            "optional" to dep.optional,
                        )
                    },
                ),
            ),
        )
    }

    return internalPlugins.map { entry(it.manifest) }
}
