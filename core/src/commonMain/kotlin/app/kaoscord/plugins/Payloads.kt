package app.kaoscord.plugins

import app.kaoscord.plugins.external.MANIFEST_FORMAT
import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable

@Serializable
data class VersionPayload(val nums: List<Int>, val label: String?)

@Serializable
data class DependencyPayload(val version: String, val optional: Boolean)

@Serializable
data class ManifestPayload
@OptIn(ExperimentalSerializationApi::class)
constructor(
    @EncodeDefault(EncodeDefault.Mode.ALWAYS) val format: Int = MANIFEST_FORMAT,
    val id: String,
    val name: String,
    val description: String,
    val author: String,
    val contributors: List<String>,
    val icon: String?,
    val dependencies: Map<String, DependencyPayload>,
    val version: VersionPayload,
    @EncodeDefault(EncodeDefault.Mode.ALWAYS) val i18n: Map<String, LocalizedText> = emptyMap(),
    @EncodeDefault(EncodeDefault.Mode.ALWAYS) val library: Boolean = false,
)

@Serializable
data class SourcePayload(val repo: String?, val channel: String, val held: Boolean)

@Serializable
data class PluginPayload
@OptIn(ExperimentalSerializationApi::class)
constructor(
    val manifest: ManifestPayload,
    val script: String?,
    val internal: Boolean,
    val essential: Boolean,
    val enabledByDefault: Boolean,
    val api: Boolean,
    val source: SourcePayload?,
    val hasStub: Boolean,
    @EncodeDefault(EncodeDefault.Mode.ALWAYS) val unsatisfiedOptionalDependencies: List<String> = emptyList(),
    @EncodeDefault(EncodeDefault.Mode.ALWAYS) val errors: List<PluginError> = emptyList(),
    val failed: Boolean = false,
)

fun Version.toPayload(): VersionPayload = VersionPayload(nums, label)

fun PluginManifest.toPayload(): ManifestPayload = ManifestPayload(
    id = id,
    name = name,
    description = description,
    author = author,
    contributors = contributors,
    icon = icon,
    dependencies = dependencies.mapValues { (_, dep) ->
        DependencyPayload(dep.version.toString(), dep.optional)
    },
    version = version.toPayload(),
    i18n = i18n,
    library = library,
)
