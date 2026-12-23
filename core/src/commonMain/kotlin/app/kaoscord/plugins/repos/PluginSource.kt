package app.kaoscord.plugins.repos

import kotlinx.serialization.Serializable

@Serializable
data class PluginSource(
    val repo: String? = null,
    val hash: String? = null,
    val channel: String = REPO_CHANNEL_LATEST,
    val held: Boolean = false,
)
