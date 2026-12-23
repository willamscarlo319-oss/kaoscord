package app.kaoscord.xposed.tweaks.plugins.internal

import app.kaoscord.core.hostVersion
import app.kaoscord.plugins.*

internal var DISCORD_VERSION: Version
    get() = hostVersion
    set(value) {
        hostVersion = value
    }

internal val apiProviderPlugin = internalPlugin(
    PluginManifest(
        id = API_DEPENDENCY_ID,
        name = "API de plugins",
        description = "Fornece a API de plugins do KaosCord.",
        author = "KaosCord",
        version = API_VERSION,
    ),
    setOf(InternalPluginFlags.INTERNAL, InternalPluginFlags.ESSENTIAL, InternalPluginFlags.API),
) {}

internal val discordProviderPlugin by lazy {
    internalPlugin(
        PluginManifest(
            id = DISCORD_DEPENDENCY_ID,
            name = "Discord",
            description = "Fornece a versão do app Discord em uso.",
            author = "Discord",
            version = DISCORD_VERSION,
        ),
        setOf(InternalPluginFlags.INTERNAL, InternalPluginFlags.ESSENTIAL, InternalPluginFlags.API),
    ) {}
}
