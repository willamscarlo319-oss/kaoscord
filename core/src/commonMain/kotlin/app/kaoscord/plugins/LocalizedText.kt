package app.kaoscord.plugins

import kotlinx.serialization.Serializable

@Serializable
data class LocalizedText(val name: String? = null, val description: String? = null)

private val LANGUAGE_REGEX = Regex("^[a-z]{2}(-[A-Z]{2})?$")
private const val MAX_LANGUAGES = 8
private const val MAX_NAME_LENGTH = 100
private const val MAX_DESCRIPTION_LENGTH = 600

private fun String?.clean(max: Int) = this?.trim()?.take(max)?.ifEmpty { null }

fun Map<String, LocalizedText>.sanitizedTranslations(): Map<String, LocalizedText> =
    entries
        .asSequence()
        .filter { LANGUAGE_REGEX.matches(it.key) }
        .map { (language, text) ->
            language to LocalizedText(text.name.clean(MAX_NAME_LENGTH), text.description.clean(MAX_DESCRIPTION_LENGTH))
        }
        .filter { (_, text) -> text.name != null || text.description != null }
        .take(MAX_LANGUAGES)
        .toMap()
