package app.kaoscord.xposed.tweaks

import android.content.res.Resources
import app.kaoscord.xposed.KaosCordConstants
import app.kaoscord.xposed.hook
import app.kaoscord.xposed.method
import app.kaoscord.xposed.tweak

val fixResources by tweak {
    val hostPkg = appInfo.packageName
    if (hostPkg == KaosCordConstants.TARGET_PACKAGE) return@tweak

    Resources::class.java.method(
        "getIdentifier",
        String::class.java,
        String::class.java,
        String::class.java,
    ).hook {
        before {
            if (args[2] == hostPkg) args[2] = KaosCordConstants.TARGET_PACKAGE
        }
    }
}
