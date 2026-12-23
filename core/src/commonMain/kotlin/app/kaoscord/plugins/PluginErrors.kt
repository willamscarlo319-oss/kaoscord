package app.kaoscord.plugins

import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

object PluginErrorCodes {
    const val MANIFEST_INVALID = "MANIFEST_INVALID"
    const val DEPENDENCY_MISSING = "DEPENDENCY_MISSING"
    const val DEPENDENCY_UNSATISFIED = "DEPENDENCY_UNSATISFIED"
    const val DEPENDENCY_FAILED = "DEPENDENCY_FAILED"
    const val DEPENDENCY_CYCLE = "DEPENDENCY_CYCLE"
    const val LOAD_FAILED = "LOAD_FAILED"

    const val PLUGIN_ERROR = "PLUGIN_ERROR"

    const val INSTALL_INVALID_ZIP = "INSTALL_INVALID_ZIP"
    const val INSTALL_VERIFY_FAILED = "INSTALL_VERIFY_FAILED"
    const val INSTALL_MISMATCH = "INSTALL_MISMATCH"
    const val INSTALL_FAILED = "INSTALL_FAILED"

    const val INVALID_ARGUMENT = "INVALID_ARGUMENT"

    const val NOT_ALLOWED = "NOT_ALLOWED"

    const val NOT_FOUND = "NOT_FOUND"
    const val RESOLVE_FAILED = "RESOLVE_FAILED"

    const val DEPENDENCIES_UNSATISFIED = "DEPENDENCIES_UNSATISFIED"

    const val RELOAD_REQUIRED = "RELOAD_REQUIRED"

    const val STORAGE_FAILED = "STORAGE_FAILED"

    const val UNKNOWN = "UNKNOWN"
}

open class PluginSystemError(
    val code: String,
    message: String,
    cause: Throwable? = null,
    val details: JsonObject? = null,
) : Exception(message, cause)

@Serializable
data class PluginError
@OptIn(ExperimentalSerializationApi::class)
constructor(
    val code: String,
    val message: String,
    @EncodeDefault(EncodeDefault.Mode.ALWAYS) val stack: String? = null,
    val details: JsonObject? = null,
)

@Serializable
data class DependencyProblemPayload(val id: String, val required: String, val installed: String?, val enabled: Boolean)

fun Throwable.toPluginError(fallbackCode: String): PluginError = PluginError(
    code = (this as? PluginSystemError)?.code ?: fallbackCode,
    message = message ?: toString(),
    stack = stackTraceToString(),
    details = (this as? PluginSystemError)?.details,
)
