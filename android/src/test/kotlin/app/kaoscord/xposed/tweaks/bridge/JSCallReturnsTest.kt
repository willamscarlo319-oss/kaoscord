package app.kaoscord.xposed.tweaks.bridge

import kotlinx.coroutines.runBlocking
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class JSCallReturnsTest {

    @Test
    fun `answers go to the call with the same id`() = runBlocking {
        val returns = JSCallReturns()
        val (first, firstAnswer) = returns.register()
        val (second, secondAnswer) = returns.register()

        returns.complete(second, "b", null)
        returns.complete(first, "a", null)

        assertEquals("a", firstAnswer.await())
        assertEquals("b", secondAnswer.await())
    }

    @Test
    fun `answers without an id go to the oldest call`() = runBlocking {
        val returns = JSCallReturns()
        val (_, first) = returns.register()
        val (_, second) = returns.register()

        returns.complete(null, "a", null)

        assertEquals("a", first.await())
        assertFalse(second.isCompleted)
    }

    @Test
    fun `a forgotten call does not take the next answer`() = runBlocking {
        val returns = JSCallReturns()
        val (timedOut, _) = returns.register()
        returns.forget(timedOut)
        val (_, next) = returns.register()

        returns.complete(null, "next", null)

        assertEquals("next", next.await())
    }

    @Test
    fun `errors fail the call and unknown ids are ignored`() = runBlocking {
        val returns = JSCallReturns()
        val (id, answer) = returns.register()

        returns.complete(id + 100, "stray", null)
        assertTrue(!answer.isCompleted)

        returns.complete(id, null, "boom")
        assertFailsWith<Error> { answer.await() }
        Unit
    }
}
