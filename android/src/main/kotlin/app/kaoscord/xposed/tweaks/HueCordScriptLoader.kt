package app.kaoscord.xposed.tweaks

import app.kaoscord.xposed.KaosCordConstants
import app.kaoscord.xposed.tweak
import app.kaoscord.xposed.tweaks.base.InjectorScope
import app.kaoscord.xposed.tweaks.base.registerScriptInjector

val kaoscordScriptLoader by tweak {
    registerScriptInjector { scope: InjectorScope ->
        runKaosCordScripts(scope)
    }
}

private fun runKaosCordScripts(scope: InjectorScope) {
    val log = scope.tweakLog
    log.i("Running KaosCord scripts...")

    try {
        val devBundle = DevLoader.awaitBundle()

        for (f in DevLoader.preloads()) {
            log.d("Running preload: ${f.absolutePath}")
            scope.runFile(f.absolutePath)
        }

        if (devBundle != null) {
            log.i("Loading development bundle: ${devBundle.absolutePath}")
            scope.runFile(devBundle.absolutePath)
        } else {
            scope.runAsset(KaosCordConstants.BUNDLE_ASSET)
        }
    } catch (e: Throwable) {
        log.e("Unable to run KaosCord scripts", e)
    }
}
