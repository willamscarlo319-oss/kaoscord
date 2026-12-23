package app.kaoscord.xposed.tweaks

import app.kaoscord.plugins.Version
import app.kaoscord.xposed.DexFinder
import app.kaoscord.xposed.loadClassOrNull
import app.kaoscord.xposed.methodHook
import app.kaoscord.xposed.tweak
import app.kaoscord.xposed.tweaks.plugins.internal.DISCORD_VERSION
import de.robv.android.xposed.XposedBridge.hookAllConstructors
import de.robv.android.xposed.XposedHelpers
import org.luckypray.dexkit.query.enums.StringMatchType

var DISCORD_OTA_COMMIT: String? = null

private val VERSION_NAME = Regex("""^\d+(\.\d+)+$""")

val discordVersionRetriever by tweak {
    val version = try {
        val buildConfig = classLoader.loadClassOrNull("com.discord.BuildConfig")
        val nativeVersionString = buildConfig
            ?.let { XposedHelpers.getStaticObjectField(it, "VERSION_NAME_RNA") as String }
            ?: findClientInfoVersionName()

        log.i("Discord loaded with version: $nativeVersionString")
        nativeVersionString?.let(Version::parse)
    } catch (e: Throwable) {
        log.e("Unable to get the Discord version", e)
        null
    }

    if (version == null) log.w("Unknown Discord version, using 0")
    DISCORD_VERSION = version ?: Version(listOf(0))

    val updater = DiscordBundleUpdater(classLoader)
    val updaterClass = updater.updaterClass
    val getOtaCommit = updater.getOtaCommit
    if (updaterClass == null || getOtaCommit == null) {
        log.e("Unable to find Discord's bundle updater, so the OTA commit is unknown")
        return@tweak
    }

    hookAllConstructors(
        updaterClass,
        methodHook {
            after {
                try {
                    val commit = getOtaCommit.invoke(thisObject) as String?

                    if (commit != null) {
                        log.i("Running on OTA commit: $commit")
                        DISCORD_OTA_COMMIT = commit
                    } else {
                        log.i("Running on local commit")
                    }
                } catch (e: Throwable) {
                    log.e("Unable to get Discord OTA commit", e)
                }
            }
        }.build(),
    )
}

private fun findClientInfoVersionName(): String? = DexFinder.findString("ClientInfo.versionName") {
    findMethod {
        matcher {
            addUsingString("Discord-Android/", StringMatchType.StartsWith)
            addUsingString(";RNA", StringMatchType.EndsWith)
        }
    }.singleOrNull()?.usingStrings?.singleOrNull(VERSION_NAME::matches)
}
