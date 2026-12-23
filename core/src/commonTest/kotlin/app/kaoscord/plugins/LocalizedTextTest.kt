package app.kaoscord.plugins

import app.kaoscord.core.KaosCordJson
import app.kaoscord.core.logger
import app.kaoscord.plugins.external.ExternalManifest
import app.kaoscord.plugins.repos.REPO_INDEX_FORMAT
import app.kaoscord.plugins.repos.parseRepoIndex
import kotlin.test.Test
import kotlin.test.assertEquals

class LocalizedTextTest {
    @Test
    fun `keeps valid languages, trims text and drops empty or invalid entries`() {
        val cleaned = mapOf(
            "en" to LocalizedText("  Read All ", " Marks all "),
            "pt-BR" to LocalizedText(description = "Marca tudo"),
            "EN" to LocalizedText("Bad"),
            "../x" to LocalizedText("Bad"),
            "es" to LocalizedText(" ", ""),
        ).sanitizedTranslations()

        assertEquals(
            mapOf(
                "en" to LocalizedText("Read All", "Marks all"),
                "pt-BR" to LocalizedText(null, "Marca tudo"),
            ),
            cleaned,
        )
    }

    @Test
    fun `caps the length of the name`() {
        val name = "x".repeat(300)
        val cleaned = mapOf("en" to LocalizedText(name)).sanitizedTranslations()

        assertEquals(100, cleaned.getValue("en").name?.length)
    }

    @Test
    fun `the manifest carries its translations`() {
        val manifest = KaosCordJson.decodeFromString<ExternalManifest>(
            """
            {
              "format": 1, "id": "a.b", "name": "A", "version": "1.0.0",
              "i18n": { "en": { "name": "A EN", "description": "In English" } }
            }
            """.trimIndent(),
        ).toPluginManifest()

        assertEquals(mapOf("en" to LocalizedText("A EN", "In English")), manifest.i18n)
        assertEquals(manifest.i18n, manifest.toPayload().i18n)
    }

    @Test
    fun `the repository index carries the translations of each plugin`() {
        val index = parseRepoIndex(
            """
            {
              "format": $REPO_INDEX_FORMAT,
              "name": "Repo",
              "plugins": {
                "a.b": {
                  "name": "A",
                  "i18n": { "en": { "name": "A EN" }, "bad lang": { "name": "x" } },
                  "channels": { "latest": "1.0.0" },
                  "versions": {
                    "1.0.0": {
                      "url": "https://example.test/a.zip",
                      "sha256": "${"0".repeat(64)}",
                      "size": 1
                    }
                  }
                }
              }
            }
            """.trimIndent(),
            "https://example.test/plugins",
            logger("test"),
        )

        assertEquals(mapOf("en" to LocalizedText("A EN")), index.plugins.getValue("a.b").i18n)
    }
}
