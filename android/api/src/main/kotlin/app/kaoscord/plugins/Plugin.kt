package app.kaoscord.plugins

abstract class Plugin internal constructor(val manifest: PluginManifest) {
    open fun start(ctx: PluginScope) {}

    open fun stop(ctx: PluginScope) {}
}
