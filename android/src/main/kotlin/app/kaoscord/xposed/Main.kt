package app.kaoscord.xposed

import android.app.Activity
import android.content.Context
import android.content.pm.ApplicationInfo
import app.kaoscord.bridge.KaosCordBridge
import app.kaoscord.xposed.api.HostScope
import app.kaoscord.xposed.tweaks.*
import app.kaoscord.xposed.tweaks.base.lifecycleSupport
import app.kaoscord.xposed.tweaks.base.scriptLoader
import app.kaoscord.xposed.tweaks.bridge.KaosCordBridgeRegistry
import app.kaoscord.xposed.tweaks.bridge.additionalBridgeMethods
import app.kaoscord.xposed.tweaks.bridge.kaoscordBridgeSupport
import app.kaoscord.xposed.tweaks.plugins.pluginInstallMethods
import app.kaoscord.xposed.tweaks.plugins.pluginLoader
import app.kaoscord.xposed.tweaks.plugins.pluginMethods
import app.kaoscord.xposed.tweaks.plugins.pluginStates
import app.kaoscord.xposed.tweaks.plugins.repos.pluginRepos
import de.robv.android.xposed.IXposedHookLoadPackage
import de.robv.android.xposed.IXposedHookZygoteInit
import de.robv.android.xposed.callbacks.XC_LoadPackage

private lateinit var modulePath: String

@Suppress("UNUSED")
class Main :
    IXposedHookLoadPackage,
    IXposedHookZygoteInit {
    @Volatile
    private var hooked = false

    private val tweaks: List<TweakSpec> = listOf(
        lifecycleSupport,
        kaoscordBridgeSupport,
        scriptLoader,
        discordVersionRetriever,

        fixResources,

        caches,
        pluginStates,
        pluginRepos,

        devLoader,
        kaoscordBundleManifest,

        recoveryCompanion,
        discordDevSupport,
        additionalBridgeMethods,
        pluginLoader,
        pluginMethods,
        pluginInstallMethods,
        kaoscordScriptLoader,
    )

    override fun initZygote(startupParam: IXposedHookZygoteInit.StartupParam) {
        modulePath = startupParam.modulePath
    }

    override fun handleLoadPackage(param: XC_LoadPackage.LoadPackageParam) {
        if (param.processName != param.packageName) return

        if (hooked) return
        hooked = true

        val ctx = HostScopeImpl(
            modulePath = modulePath,
            appInfo = param.appInfo,
            classLoader = param.classLoader,
        )
        DexFinder.init(param.appInfo, param.classLoader, modulePath)
        for (spec in tweaks) spec.applyTo(ctx)
        DexFinder.release()
    }
}

private class HostScopeImpl(
    override val modulePath: String,
    override val appInfo: ApplicationInfo,
    override val classLoader: ClassLoader,
) : HostScope {
    override val bridge: KaosCordBridge get() = KaosCordBridgeRegistry
    override val dexFinder: DexFinder get() = DexFinder
    override fun withAppContext(block: (Context) -> Unit) = app.kaoscord.xposed.tweaks.base.withAppContext(block)
    override fun withAppActivity(block: (Activity) -> Unit) = app.kaoscord.xposed.tweaks.base.withAppActivity(block)
}
