package app.kaoscord.plugins.external

import app.kaoscord.plugins.LocalizedText
import app.kaoscord.plugins.PluginDependency
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.RESERVED_DEPENDENCY_IDS
import app.kaoscord.plugins.Version
import app.kaoscord.plugins.VersionRange
import app.kaoscord.plugins.sanitizedTranslations
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

const val MANIFEST_FILE = "manifest.json"

const val MANIFEST_FORMAT = 1

@Serializable
data class ExternalManifest(
    val format: Int,
    val id: String,
    val name: String,
    val description: String = "",
    val author: String = "",
    val contributors: List<String> = emptyList(),
    val icon: String? = null,
    val version: String,
    val dependencies: Map<String, ExternalDependency> = emptyMap(),
    val dist: ExternalDist? = null,
    val i18n: Map<String, LocalizedText> = emptyMap(),
    val library: Boolean = false,
) {
    fun toPluginManifest() = PluginManifest(
        id = id,
        name = name,
        description = description,
        author = author,
        contributors = contributors,
        icon = icon?.let(::validatedPluginIcon),
        dependencies = dependencies.entries.associate { (depId, dep) ->
            requireValidPluginId(depId)
            depId to PluginDependency(
                version = dep.version?.let(VersionRange::parse) ?: VersionRange.ANY,
                optional = dep.optional,
            )
        },
        version = Version.parse(version),
        i18n = i18n.sanitizedTranslations(),
        library = library,
    )
}

@Serializable
data class ExternalDependency(val version: String? = null, val optional: Boolean = false)

@Serializable
data class ExternalDist(val script: String? = null, val android: ExternalAndroidDist? = null)

@Serializable
data class ExternalAndroidDist(val path: String, @SerialName("class") val className: String)

private const val MAX_ICON_DATA_URL_LENGTH = 128 * 1024

private val URI_SCHEME_REGEX = Regex("^[A-Za-z][A-Za-z0-9+.-]*:")

fun validatedPluginIcon(icon: String): String? = when {
    icon.startsWith("data:") -> icon.takeIf { it.length <= MAX_ICON_DATA_URL_LENGTH }
    URI_SCHEME_REGEX.containsMatchIn(icon) -> null
    else -> icon
}

fun ExternalManifest.validate() {
    require(format == MANIFEST_FORMAT) {
        "O plugin '$id' usa o formato de manifesto $format, que não é compatível (compatível: $MANIFEST_FORMAT)"
    }
    requireValidPluginId(id)
    Version.parse(version)

    for (reservedId in RESERVED_DEPENDENCY_IDS) {
        require(reservedId in dependencies) {
            "O plugin '$id' não declara a dependência obrigatória '$reservedId'"
        }
    }
    for ((depId, dep) in dependencies) {
        requireValidPluginId(depId)
        dep.version?.let(VersionRange::parse)
        require(!(dep.optional && depId in RESERVED_DEPENDENCY_IDS)) {
            "Plugin '$id': a dependência '$depId' não pode ser opcional"
        }
    }
}

private val PLUGIN_ID_REGEX = Regex("[a-zA-Z0-9.-]+")

fun requireValidPluginId(id: String) {
    require(PLUGIN_ID_REGEX.matches(id) && ".." !in id && !id.startsWith(".")) {
        "ID de plugin inválido: $id"
    }
}
