package app.kaoscord.xposed.tweaks

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.os.Build
import androidx.annotation.RequiresApi
import app.kaoscord.plugins.PluginStatesStore
import app.kaoscord.xposed.ensureFile
import app.kaoscord.xposed.tweak
import app.kaoscord.xposed.tweaks.plugins.pluginPaths
import java.io.File
import kotlin.properties.Delegates

lateinit var crashCountFile: File
var crashCount by Delegates.notNull<Int>()
var crashRecoveryTriggered = false

val recoveryCompanion by tweak {
    crashCountFile = File(appInfo.dataDir, "files/kaoscord/recovery_crash_count").apply {
        mkdirs()
        ensureFile()
    }

    if (!crashCountFile.exists() || crashCountFile.readText().toIntOrNull()
            ?.also(::setCrashCountAndIncrementInFile) == null
    ) {
        resetCrashCount()
        return@tweak
    }

    log.i("Crash count: $crashCount")

    if (crashCount >= 3) {
        crashRecoveryTriggered = true
        PluginStatesStore.setActiveSlot(pluginPaths(appInfo.dataDir), PluginStatesStore.DEFAULTS_SLOT, true)
        resetCrashCount()
        return@tweak
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        withAppContext { ctx ->
            val lastExit = runCatching {
                ctx.getSystemService(ActivityManager::class.java)
                    .getHistoricalProcessExitReasons(appInfo.packageName, 0, 0)
                    .firstOrNull { it.processName == appInfo.packageName }
            }.onFailure { log.e(it) { "Failed to get last exit reason" } }.getOrNull() ?: return@withAppContext

            if (lastExit.reason !in CRASH_EXIT_REASONS) {
                log.i("Last exit was not a crash (reason ${lastExit.reason}), resetting")
                setCrashCountAndIncrementInFile(0)
            }
        }
    }
}

@RequiresApi(Build.VERSION_CODES.R)
private val CRASH_EXIT_REASONS = setOf(
    ApplicationExitInfo.REASON_CRASH,
    ApplicationExitInfo.REASON_CRASH_NATIVE,
    ApplicationExitInfo.REASON_ANR,
)

private fun setCrashCountAndIncrementInFile(count: Int) {
    crashCount = count
    crashCountFile.writeText((count + 1).toString())
}

fun resetCrashCount() {
    crashCountFile.writeText("0")
    crashCount = 0
}
