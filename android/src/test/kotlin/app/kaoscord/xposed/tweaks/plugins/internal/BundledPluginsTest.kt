package app.kaoscord.xposed.tweaks.plugins.internal

import app.kaoscord.plugins.RESERVED_DEPENDENCY_IDS
import app.kaoscord.plugins.Version
import app.kaoscord.plugins.parseBundleManifest
import app.kaoscord.xposed.tweaks.plugins.PluginFactory
import kotlin.test.Test
import kotlin.test.assertEquals

class BundledPluginsTest {
    private fun parseBundledPlugins(json: String): List<PluginFactory> {
        val manifest = parseBundleManifest(json) ?: error("Failed to parse bundle manifest")
        return bundledPlugins(manifest)
    }

    @Test
    fun `reads ids, dependencies and the bundle version`() {
        val plugins = parseBundledPlugins(
            """
            {
              "version": "1.2.3-rc1",
              "plugins": [
                { "id": "kaoscord.settings" },
                {
                  "id": "kaoscord.settings.plugins",
                  "dependencies": { "kaoscord.settings": { "version": ">=1.0" } }
                }
              ]
            }
            """.trimIndent(),
        )

        assertEquals(listOf("kaoscord.settings", "kaoscord.settings.plugins"), plugins.map { it.manifest.id })

        val settings = plugins[0].manifest
        assertEquals(Version.parse("1.2.3-rc1"), settings.version)
        assertEquals(RESERVED_DEPENDENCY_IDS, settings.dependencies.keys)

        val dep = plugins[1].manifest.dependencies.getValue("kaoscord.settings")
        assertEquals(">=1.0", dep.version.toString())
        assertEquals(false, dep.optional)
    }

    @Test
    fun `builds an empty plugin, since the implementation is in the bundle`() {
        val plugins = parseBundledPlugins("""{"version":"1.0.0","plugins":[{"id":"kaoscord.settings"}]}""")
        val factory = plugins.single()

        assertEquals(
            setOf(InternalPluginFlags.INTERNAL),
            factory.internalFlags,
        )
    }

    @Test
    fun `enablement from the manifest`() {
        val plugins = parseBundledPlugins(
            """
            {
              "version": "1.0.0",
              "plugins": [
                { "id": "kaoscord.settings", "essential": true },
                { "id": "kaoscord.no-track", "enabledByDefault": true },
                { "id": "kaoscord.api.hidden" }
              ]
            }
            """.trimIndent(),
        )

        val flags = plugins.associate { it.manifest.id to it.internalFlags }

        assertEquals(
            setOf(InternalPluginFlags.INTERNAL, InternalPluginFlags.ESSENTIAL),
            flags.getValue("kaoscord.settings"),
        )
        assertEquals(
            setOf(InternalPluginFlags.INTERNAL, InternalPluginFlags.ENABLED_BY_DEFAULT),
            flags.getValue("kaoscord.no-track"),
        )
        assertEquals(setOf(InternalPluginFlags.INTERNAL), flags.getValue("kaoscord.api.hidden"))
    }

    @Test
    fun `stubs can override the bundle version`() {
        val plugins = parseBundledPlugins(
            """
            {
              "version": "1.0.0",
              "plugins": [
                { "id": "kaoscord.api.themes", "version": "0.1.0", "defaultSource": { "repo": "https://example.com" } },
                { "id": "kaoscord.settings", "version": "2.0.0" }
              ]
            }
            """.trimIndent(),
        )

        assertEquals(listOf("kaoscord.api.themes"), plugins.map { it.manifest.id })
        assertEquals(Version.parse("0.1.0"), plugins.single().manifest.version)
    }

    @Test
    fun `stubs carry their metadata`() {
        val plugins = parseBundledPlugins(
            """
            {
              "version": "1.0.0",
              "plugins": [
                {
                  "id": "kaoscord.settings.themes",
                  "name": "Theme Settings",
                  "description": "Manage your themes.",
                  "author": "KaosCord",
                  "icon": "PaintPaletteIcon",
                  "defaultSource": { "repo": "https://example.com" }
                }
              ]
            }
            """.trimIndent(),
        )

        val manifest = plugins.single().manifest
        assertEquals("Theme Settings", manifest.name)
        assertEquals("Manage your themes.", manifest.description)
        assertEquals("KaosCord", manifest.author)
        assertEquals("PaintPaletteIcon", manifest.icon)
    }

    @Test
    fun `a malformed entry does not take the rest of the set down`() {
        val plugins = parseBundledPlugins(
            """
            {
              "version": "1.0.0",
              "plugins": [
                { "id": "../escape" },
                { "id": "kaoscord.settings" }
              ]
            }
            """.trimIndent(),
        )

        assertEquals(listOf("kaoscord.settings"), plugins.map { it.manifest.id })
    }
}
