package app.kaoscord.plugins

import app.kaoscord.core.API_VERSION_STRING

data class PluginManifest(
    val id: String,
    val name: String,
    val description: String,
    val author: String,
    val contributors: List<String> = emptyList(),
    val icon: String? = null,
    val dependencies: Map<String, PluginDependency> = emptyMap(),
    val version: Version,
    val i18n: Map<String, LocalizedText> = emptyMap(),
    val library: Boolean = false,
)

data class PluginDependency(val version: VersionRange = VersionRange.ANY, val optional: Boolean = false)

val API_VERSION: Version = Version.parse(API_VERSION_STRING)

const val API_DEPENDENCY_ID: String = "kaoscord.api"

const val DISCORD_DEPENDENCY_ID: String = "discord"

val RESERVED_DEPENDENCY_IDS: Set<String> = setOf(API_DEPENDENCY_ID, DISCORD_DEPENDENCY_ID)
