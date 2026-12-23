package app.kaoscord.core

import okio.FileSystem
import okio.ForwardingFileSystem
import okio.IOException
import okio.Path
import okio.Path.Companion.toPath
import okio.fakefilesystem.FakeFileSystem
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class FilesTest {
    private val fs = FakeFileSystem()
    private val dir = "/data".toPath()

    @Test
    fun `atomicWrite creates parent directories and leaves no temp file`() {
        val target = dir / "nested" / "file"
        fs.atomicWriteUtf8(target, "hello")

        assertEquals("hello", fs.readUtf8OrNull(target))
        assertTrue(fs.list(dir / "nested").none { it.name.endsWith(".tmp") })
    }

    @Test
    fun `atomicWrite replaces existing contents`() {
        val target = dir / "file"
        fs.atomicWriteUtf8(target, "old")
        fs.atomicWriteUtf8(target, "new")

        assertEquals("new", fs.readUtf8OrNull(target))
    }

    @Test
    fun `a failed write leaves the old contents and no temp file`() {
        val target = dir / "file"
        fs.atomicWriteUtf8(target, "old")

        assertFailsWith<IllegalStateException> {
            fs.atomicWrite(target) { sink ->
                sink.writeUtf8("partial")
                error("boom")
            }
        }

        assertEquals("old", fs.readUtf8OrNull(target))
        assertTrue(fs.list(dir).none { it.name.endsWith(".tmp") })
    }

    @Test
    fun `a completed write leaves no backup behind`() {
        val target = dir / "file"
        fs.atomicWriteUtf8(target, "old")
        fs.atomicWriteUtf8(target, "new")

        assertFalse(fs.exists(dir / "file.bak"))
    }

    private class WatchingFileSystem(delegate: FileSystem, private val watched: Path) : ForwardingFileSystem(delegate) {
        var cannotReplace = false
        val gaps = mutableListOf<String>()

        override fun atomicMove(source: Path, target: Path) {
            if (source == watched) gaps += "moved away"
            if (cannotReplace && delegate.exists(target)) throw IOException("target exists")
            super.atomicMove(source, target)
        }

        override fun delete(path: Path, mustExist: Boolean) {
            if (path == watched) gaps += "deleted"
            super.delete(path, mustExist)
        }
    }

    @Test
    fun `replacing never leaves the target missing`() {
        val target = dir / "file"
        val watching = WatchingFileSystem(fs, target)
        watching.atomicWriteUtf8(target, "old")
        fs.write(dir / "file.bak") { writeUtf8("stale") }

        watching.atomicWriteUtf8(target, "new")
        watching.atomicWriteUtf8(target, "newer")

        assertEquals("newer", fs.readUtf8OrNull(target))
        assertEquals(emptyList(), watching.gaps)
    }

    @Test
    fun `replacing still works where a move cannot overwrite`() {
        val target = dir / "file"
        val watching = WatchingFileSystem(fs, target).apply { cannotReplace = true }
        watching.atomicWriteUtf8(target, "old")
        watching.atomicWriteUtf8(target, "new")

        assertEquals("new", fs.readUtf8OrNull(target))
        assertTrue(fs.list(dir).none { it.name.contains(".tmp") })
    }

    @Test
    fun `overlapping writes do not share a temp file`() {
        val target = dir / "file"
        fs.atomicWrite(target) { outer ->
            outer.writeUtf8("first")
            fs.atomicWriteUtf8(target, "second")
        }

        assertEquals("first", fs.readUtf8OrNull(target))
        assertTrue(fs.list(dir).none { it.name.contains(".tmp") })
    }

    @Test
    fun `readUtf8OrNull returns null for a missing file`() {
        assertNull(fs.readUtf8OrNull(dir / "missing"))
    }

    @Test
    fun `readOrNull returns null for missing and empty files`() {
        fs.createDirectories(dir)
        fs.write(dir / "empty") {}

        assertNull(fs.readOrNull(dir / "missing") { it.readUtf8() })
        assertNull(fs.readOrNull(dir / "empty") { it.readUtf8() })
        assertNull(fs.readOrNull(dir) { it.readUtf8() })
    }

    @Test
    fun `listFileNames skips directories and missing roots`() {
        fs.createDirectories(dir / "sub")
        fs.write(dir / "a") { writeUtf8("a") }
        fs.write(dir / "b") { writeUtf8("b") }

        assertEquals(listOf("a", "b"), fs.listFileNames(dir).sorted())
        assertTrue(fs.listFileNames(dir / "missing").isEmpty())
    }
}
