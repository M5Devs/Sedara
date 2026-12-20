package app.sedara

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.Paths

private fun sedaraDataDir(): Path {
    val base = System.getenv("APPDATA")
        ?: System.getProperty("user.home")
    return Paths.get(base, ".sedara")
}

private class JsonFileStorage(private val fileName: String) {
    private val path: Path = sedaraDataDir().resolve(fileName)

    suspend fun read(): String? = withContext(Dispatchers.IO) {
        if (!Files.exists(path)) return@withContext null
        runCatching { Files.readString(path) }.getOrNull()
    }

    suspend fun write(value: String) {
        withContext(Dispatchers.IO) {
            Files.createDirectories(path.parent)
            val temp = path.resolveSibling("${path.fileName}.tmp")
            Files.writeString(temp, value)
            Files.move(
                temp,
                path,
                java.nio.file.StandardCopyOption.REPLACE_EXISTING,
                java.nio.file.StandardCopyOption.ATOMIC_MOVE
            )
        }
    }
}

class DesktopSettingsStorage : SettingsStorage {
    private val storage = JsonFileStorage("settings.json")
    override suspend fun read(): String? = storage.read()
    override suspend fun write(value: String) = storage.write(value)
}

class DesktopHistoryStorage : HistoryStorage {
    private val storage = JsonFileStorage("history.json")
    override suspend fun read(): String? = storage.read()
    override suspend fun write(value: String) = storage.write(value)
}
