package app.kaoscord.plugins.repos

import app.kaoscord.core.KaosCordJson
import app.kaoscord.core.Logger
import app.kaoscord.plugins.LocalizedText
import app.kaoscord.plugins.Version
import app.kaoscord.plugins.VersionRange
import app.kaoscord.plugins.external.ExternalDependency
import app.kaoscord.plugins.external.requireValidPluginId
import app.kaoscord.plugins.external.validatedPluginIcon
import app.kaoscord.plugins.sanitizedTranslations
import kotlinx.serialization.Serializable

const val REPO_INDEX_FORMAT = 1

@Serializable
data class RepoIndex(
    val format: Int,
    val name: String,
    val description: String = "",
    val icon: String? = null,
    val plugins: Map<String, RepoPlugin> = emptyMap(),
)

@Serializable
data class RepoPlugin(
    val name: String,
    val description: String = "",
    val author: String = "",
    val contributors: List<String> = emptyList(),
    val icon: String? = null,
    val channels: Map<String, String> = emptyMap(),
    val versions: Map<String, RepoVersion> = emptyMap(),
    val i18n: Map<String, LocalizedText> = emptyMap(),
    val library: Boolean = false,
)

@Serializable
data class RepoVersion(
    val url: String,
    val sha256: String,
    val size: Long,
    val dependencies: Map<String, ExternalDependency> = emptyMap(),
)

const val REPO_CHANNEL_LATEST = "latest"

private val SHA256_HEX_REGEX = Regex("^[0-9a-f]{64}$")

private fun isAbsoluteHttpUrl(url: String) = url.startsWith("https://") || url.startsWith("http://")

fun parseRepoIndex(json: String, repoUrl: String, log: Logger): RepoIndex {
    val raw = KaosCordJson.decodeFromString<RepoIndex>(json)
    require(raw.format == REPO_INDEX_FORMAT) {
        "O repositório '$repoUrl' usa o formato de índice ${raw.format}, que não é compatível " +
            "(compatível: $REPO_INDEX_FORMAT)"
    }

    fun warn(message: String) = log.w("Repository '$repoUrl': $message")

    val plugins = buildMap {
        for ((id, plugin) in raw.plugins) {
            try {
                requireValidPluginId(id)
            } catch (e: IllegalArgumentException) {
                warn("dropped plugin entry '$id': ${e.message}")
                continue
            }

            val versions = buildMap {
                for ((versionKey, version) in plugin.versions) {
                    val problem = validateRepoVersion(versionKey, version)
                    if (problem != null) {
                        warn("dropped version '$id@$versionKey': $problem")
                        continue
                    }
                    put(versionKey, version)
                }
            }
            if (versions.isEmpty()) {
                warn("dropped plugin entry '$id': no valid versions")
                continue
            }

            val channels = buildMap {
                for ((channel, target) in plugin.channels) {
                    if (target !in versions) {
                        warn("dropped channel '$id/$channel': it points to missing version '$target'")
                        continue
                    }
                    put(channel, target)
                }
            }

            put(
                id,
                plugin.copy(
                    icon = plugin.icon?.let(::validatedPluginIcon),
                    channels = channels,
                    versions = versions,
                    i18n = plugin.i18n.sanitizedTranslations(),
                ),
            )
        }
    }

    return raw.copy(icon = raw.icon?.let(::validatedPluginIcon), plugins = plugins)
}

private fun validateRepoVersion(versionKey: String, version: RepoVersion): String? {
    try {
        Version.parse(versionKey)
    } catch (e: IllegalArgumentException) {
        return "invalid version string: ${e.message}"
    }
    if (!isAbsoluteHttpUrl(version.url)) return "url must be absolute: '${version.url}'"
    if (!SHA256_HEX_REGEX.matches(version.sha256)) return "malformed sha256 digest"
    if (version.size <= 0) return "non-positive size"
    for ((depId, dep) in version.dependencies) {
        try {
            requireValidPluginId(depId)
            dep.version?.let(VersionRange::parse)
        } catch (e: IllegalArgumentException) {
            return "invalid dependency '$depId': ${e.message}"
        }
    }
    return null
}
