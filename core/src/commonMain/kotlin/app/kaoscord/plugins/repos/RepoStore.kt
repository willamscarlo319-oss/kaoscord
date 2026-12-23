package app.kaoscord.plugins.repos

import app.kaoscord.core.*
import app.kaoscord.plugins.PluginErrorCodes
import app.kaoscord.plugins.PluginPaths
import app.kaoscord.plugins.PluginSystemError
import kotlinx.serialization.Serializable
import okio.ByteString.Companion.encodeUtf8
import okio.ByteString.Companion.toByteString
import okio.Path
import kotlin.concurrent.Volatile

const val INTERNAL_REPO_URL = "kaoscord://internal"

@Serializable
data class UserRepo(val url: String, val enabled: Boolean = true)

@Serializable
private data class ReposConfig(val format: Int = REPOS_CONFIG_FORMAT, val repos: List<UserRepo> = emptyList())

private const val REPOS_CONFIG_FORMAT = 1

object RepoStore {
    private const val REPOS_FILE = "repos.json"
    private const val CACHE_DIR = "cache"
    private const val INDEX_FILE = "index.json"
    private const val ETAG_FILE = "etag"

    val log: Logger = logger("pluginRepos")

    private val lock = Lock()

    @Volatile
    private var paths: PluginPaths? = null

    @Volatile
    private var repos: List<UserRepo>? = null

    private val loaded: PluginPaths get() = paths ?: error("RepoStore not loaded")

    fun ensureLoaded(paths: PluginPaths): List<UserRepo> {
        repos?.let { return it }
        return lock.withLock {
            repos ?: run {
                paths.fs.createDirectories(paths.repos)
                this.paths = paths
                val loaded = loadFromFileOrNull(paths, paths.repos / REPOS_FILE) ?: emptyList()
                repos = loaded
                loaded
            }
        }
    }

    fun list(): List<UserRepo> = repos ?: error("RepoStore not loaded")

    fun set(entries: List<UserRepo>) = lock.withLock {
        val paths = loaded

        val seen = mutableSetOf<String>()
        for ((url) in entries) {
            if (!url.startsWith("https://") && !url.startsWith("http://")) {
                throw PluginSystemError(
                    PluginErrorCodes.INVALID_ARGUMENT,
                    "A URL do repositório precisa ser absoluta: '$url'",
                )
            }

            if (url == INTERNAL_REPO_URL) {
                throw PluginSystemError(
                    PluginErrorCodes.NOT_ALLOWED,
                    "Esta URL de repositório é reservada: '$url'",
                )
            }

            if (!seen.add(url)) {
                throw PluginSystemError(
                    PluginErrorCodes.INVALID_ARGUMENT,
                    "URL de repositório duplicada: '$url'",
                )
            }
        }

        val previous = repos.orEmpty()
        save(paths, paths.repos / REPOS_FILE, entries)
        repos = entries

        val removedUrls = previous.map { it.url } - entries.map { it.url }.toSet()
        for (removed in removedUrls) runCatching { paths.fs.deleteRecursively(cacheDirFor(removed)) }
        SourcesStore.forgetRepos(removedUrls)
    }

    fun cacheDirFor(url: String): Path = loaded.repos / CACHE_DIR / sha256Hex(url)

    fun cachedIndexFile(url: String): Path = cacheDirFor(url) / INDEX_FILE

    fun cachedETagFile(url: String): Path = cacheDirFor(url) / ETAG_FILE

    fun cachedIndex(url: String): RepoIndex? {
        val text = loaded.fs.readUtf8OrNull(cachedIndexFile(url)) ?: return null
        return try {
            parseRepoIndex(text, url, log)
        } catch (e: Exception) {
            log.e("Failed to read cached index for '$url': ${e.message}")
            null
        }
    }

    fun writeCachedIndex(url: String, text: String, etag: String?) {
        val fs = loaded.fs
        fs.createDirectories(cacheDirFor(url))
        fs.atomicWriteUtf8(cachedIndexFile(url), text)
        if (etag != null) {
            fs.atomicWriteUtf8(cachedETagFile(url), etag)
        } else {
            runCatching { fs.delete(cachedETagFile(url)) }
        }
    }

    fun cachedETag(url: String): String? {
        val fs = loaded.fs
        if (fs.metadataOrNull(cachedIndexFile(url))?.isRegularFile != true) return null
        return fs.readUtf8OrNull(cachedETagFile(url))
    }

    fun resetForTests() = lock.withLock {
        paths = null
        repos = null
    }

    private fun loadFromFileOrNull(paths: PluginPaths, file: Path): List<UserRepo>? {
        val text = paths.fs.readUtf8OrNull(file)?.takeIf { it.isNotEmpty() } ?: return null
        return try {
            val config = KaosCordJson.decodeFromString<ReposConfig>(text)
            require(config.format == REPOS_CONFIG_FORMAT) {
                "Unsupported repos config format ${config.format} (supported: $REPOS_CONFIG_FORMAT)"
            }
            config.repos
        } catch (e: Exception) {
            log.e("Failed to read repos config: ${e.message}")
            quarantine(paths, file)
            null
        }
    }

    private fun save(paths: PluginPaths, file: Path, entries: List<UserRepo>) {
        try {
            paths.fs.atomicWriteUtf8(file, KaosCordJson.encodeToString(ReposConfig(repos = entries)))
        } catch (t: Throwable) {
            throw PluginSystemError(
                PluginErrorCodes.STORAGE_FAILED,
                "Não foi possível salvar a configuração dos repositórios",
                t,
            )
        }
    }
}

internal fun quarantine(paths: PluginPaths, file: Path) {
    runCatching {
        paths.fs.atomicMove(file, file.parent!! / "${file.name}.corrupt")
    }.onFailure {
        runCatching { paths.fs.delete(file) }
    }
}

fun sha256Hex(value: String): String = value.encodeUtf8().sha256().hex()

fun sha256Hex(bytes: ByteArray): String = bytes.toByteString().sha256().hex()
