package app.kaoscord.xposed.tweaks.plugins

import app.kaoscord.core.toNativeMap
import app.kaoscord.plugins.PluginError
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginManifest
import app.kaoscord.plugins.PluginPayload
import app.kaoscord.plugins.PluginScope
import app.kaoscord.plugins.SourcePayload
import app.kaoscord.plugins.external.DiscoveryFailure
import app.kaoscord.plugins.pluginLog
import app.kaoscord.plugins.repos.PluginSource
import app.kaoscord.plugins.toJSPayload
import app.kaoscord.plugins.toPayload
import app.kaoscord.plugins.toPluginError
import app.kaoscord.xposed.tweaks.plugins.internal.InternalPluginFlags
import app.kaoscord.xposed.tweaks.plugins.internal.internalPluginOf
import java.io.File

internal fun PluginFactory.toJSPayload(
    loaded: LoadedPlugin? = null,
    bootError: PluginError? = null,
    source: PluginSource? = null,
): Map<String, Any?> = PluginPayload(
    manifest = manifest.toPayload(),
    script = readScript(),
    internal = InternalPluginFlags.INTERNAL in internalFlags,
    essential = InternalPluginFlags.ESSENTIAL in internalFlags,
    enabledByDefault = InternalPluginFlags.ENABLED_BY_DEFAULT in internalFlags,
    api = InternalPluginFlags.API in internalFlags,
    source = source?.toPayload(),
    hasStub = hasStub(manifest.id, source),
    unsatisfiedOptionalDependencies = pluginRegistry.dependencies
        .unsatisfiedOptionalDependencies(manifest.id).toList(),
    errors = buildList {
        bootError?.let(::add)
        loaded?.let { addAll(it.scope.pluginErrors) }
    },
).toNativeMap()

val PluginScope.pluginErrors: List<PluginError>
    get() = errors.replayCache.map { it.toPluginError(PluginErrorCodes.PLUGIN_ERROR) }

val PluginScope.errorsJSPayload
    get() = pluginErrors.map { it.toJSPayload() }

internal fun DiscoveryFailure.toJSPayload(manifest: PluginManifest, source: PluginSource? = null): Map<String, Any?> =
    PluginPayload(
        manifest = manifest.toPayload(),
        script = null,
        internal = false,
        essential = false,
        enabledByDefault = false,
        api = false,
        source = source?.toPayload(),
        hasStub = hasStub(manifest.id, source),
        errors = errors,
        failed = true,
    ).toNativeMap()

private fun hasStub(id: String, source: PluginSource?) = source != null && internalPluginOf(id) != null

internal fun PluginSource.toPayload(): SourcePayload = SourcePayload(repo = repo, channel = channel, held = held)

internal fun PluginSource.toJSPayload(): Map<String, Any?> = toPayload().toNativeMap()

private fun PluginFactory.readScript(): String? = scriptPath?.let { path ->
    try {
        File(path).readText()
    } catch (e: Throwable) {
        pluginLog.e("Failed to read plugin script for ${manifest.id}: $path", e)
        null
    }
}
