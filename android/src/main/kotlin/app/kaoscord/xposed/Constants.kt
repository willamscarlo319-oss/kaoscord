package app.kaoscord.xposed

object KaosCordConstants {
    const val TARGET_PACKAGE = "com.discord"

    const val FILES_DIR = "files/kaoscord"
    const val CACHE_DIR = "cache/kaoscord"
    const val MAIN_SCRIPT_FILE = "bundle.js"
    const val BUNDLE_MANIFEST_FILE = "manifest.json"
    const val PRELOADS_DIR = "preloads"

    const val LOADER_NAME = "KaosCordAndroid"
    val LOADER_VERSION
        get() = BuildConfig.VERSION_NAME
    val USER_AGENT
        get() = "KaosCordAndroid/$LOADER_VERSION"

    const val BUNDLE_ASSET = "assets://kaoscord.bundle"
}

val scriptAssets = emptyList<String>()
