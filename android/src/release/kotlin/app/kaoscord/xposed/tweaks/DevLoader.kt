package app.kaoscord.xposed.tweaks

import app.kaoscord.xposed.tweak
import java.io.File

object DevLoader {
    fun awaitBundle(): File? = null

    fun readBundleManifest(): String? = null

    fun preloads(): List<File> = emptyList()

    val recoveryOptions: List<Pair<String, () -> Unit>> = emptyList()
}

val devLoader by tweak {}
