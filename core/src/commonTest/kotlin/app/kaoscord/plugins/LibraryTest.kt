package app.kaoscord.plugins

import app.kaoscord.core.KaosCordJson
import app.kaoscord.core.logger
import app.kaoscord.plugins.external.ExternalManifest
import app.kaoscord.plugins.repos.REPO_INDEX_FORMAT
import app.kaoscord.plugins.repos.parseRepoIndex
import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class LibraryTest {
    private fun manifest(extra: String) = KaosCordJson.decodeFromString<ExternalManifest>(
        """{ "format": 1, "id": "a.b", "name": "A", "version": "1.0.0"$extra }""",
    ).toPluginManifest()

    @Test
    fun `the manifest says whether the plugin is a library`() {
        val library = manifest(""", "library": true""")
        assertTrue(library.library)
        assertTrue(library.toPayload().library)
        assertFalse(manifest("").toPayload().library)
    }

    @Test
    fun `the repository index says whether each plugin is a library`() {
        val index = parseRepoIndex(
            """
            {
              "format": $REPO_INDEX_FORMAT,
              "name": "Repo",
              "plugins": {
                "a.b": {
                  "name": "A",
                  "library": true,
                  "channels": { "latest": "1.0.0" },
                  "versions": {
                    "1.0.0": { "url": "https://example.test/a.zip", "sha256": "${"0".repeat(64)}", "size": 1 }
                  }
                },
                "c.d": {
                  "name": "C",
                  "channels": { "latest": "1.0.0" },
                  "versions": {
                    "1.0.0": { "url": "https://example.test/c.zip", "sha256": "${"0".repeat(64)}", "size": 1 }
                  }
                }
              }
            }
            """.trimIndent(),
            "https://example.test/plugins",
            logger("test"),
        )

        assertTrue(index.plugins.getValue("a.b").library)
        assertFalse(index.plugins.getValue("c.d").library)
    }
}
