package app.kaoscord.xposed.tweaks.plugins

import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import java.util.concurrent.atomic.AtomicReference
import kotlin.test.Test
import kotlin.test.assertNull

class PluginJobScopeTest {

    @Test
    fun `a failing plugin job does not reach the crash handler`() {
        val crashed = AtomicReference<Throwable?>()
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { _, e -> crashed.set(e) }
        try {
            runBlocking { pluginJobScope.launch { error("boom") }.join() }
            Thread.sleep(100)
            assertNull(crashed.get())
        } finally {
            Thread.setDefaultUncaughtExceptionHandler(previous)
        }
    }
}
