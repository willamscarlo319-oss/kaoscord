package app.kaoscord.plugins

import app.kaoscord.core.KaosCordJson
import app.kaoscord.plugins.external.requireValidPluginId
import app.kaoscord.plugins.repos.PluginSource
import kotlinx.serialization.Serializable

const val BUNDLE_MANIFEST_FORMAT = 1

@Serializable
data class BundleManifest(
    val format: Int = BUNDLE_MANIFEST_FORMAT,
    val version: String,
    val plugins: List<Plugin> = emptyList(),
) {
    @Serializable
    data class Plugin(
        val id: String,
        val essential: Boolean = false,
        val enabledByDefault: Boolean = false,
        val dependencies: Map<String, Dependency> = emptyMap(),
        val version: String? = null,
        val name: String? = null,
        val description: String? = null,
        val author: String? = null,
        val contributors: List<String> = emptyList(),
        val icon: String? = null,
        val defaultSource: PluginSource? = null,
    )

    @Serializable
    data class Dependency(val version: String? = null, val optional: Boolean = false)

    fun pluginManifests(): List<Pair<Plugin, PluginManifest>> {
        val bundleVersion = Version.parse(version)

        return plugins.mapNotNull { entry ->
            runCatching { entry to entry.toPluginManifest(bundleVersion) }
                .onFailure { pluginLog.e("Skipping bundled plugin '${entry.id}'", it) }
                .getOrNull()
        }
    }
}

fun parseBundleManifest(json: String) = runCatching { KaosCordJson.decodeFromString<BundleManifest>(json) }
    .onFailure { pluginLog.e("Unable to parse bundle manifest", it) }
    .getOrNull()

private fun BundleManifest.Plugin.toPluginManifest(bundleVersion: Version): PluginManifest {
    requireValidPluginId(id)
    require(version == null || defaultSource != null) { "Only stubs can override the bundle version" }

    return PluginManifest(
        id = id,
        name = name ?: id,
        description = description.orEmpty(),
        author = author.orEmpty(),
        contributors = contributors,
        icon = icon,
        dependencies = dependencies.entries.associate { (depId, dep) ->
            requireValidPluginId(depId)
            depId to PluginDependency(
                version = dep.version?.let(VersionRange::parse) ?: VersionRange.ANY,
                optional = dep.optional,
            )
        },
        version = version?.let(Version::parse) ?: bundleVersion,
    )
}
