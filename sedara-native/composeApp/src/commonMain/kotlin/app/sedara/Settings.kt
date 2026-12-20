package app.sedara

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

@Serializable
enum class AppLanguage { EN, AR }

@Serializable
enum class ThemeMode { SYSTEM, DARK, LIGHT }

@Serializable
enum class QualityPreference { HIGHEST, P720, ASK }

@Serializable
enum class XApiMode { AUTO, FXTWITTER, VXTWITTER, CUSTOM }

@Serializable
enum class XApiFormat { FXTWITTER, VXTWITTER, SEDARA_UNIFIED }

@Serializable
enum class BskyApiMode { DEFAULT, CUSTOM }

@Serializable
data class AppSettings(
    val language: AppLanguage = AppLanguage.EN,
    val autoDownloadOnShare: Boolean = false,
    val autoReadClipboard: Boolean = true,
    val defaultQuality: QualityPreference = QualityPreference.P720,
    val downloadFolder: String = "",
    val filenameFormat: FilenameFormat = FilenameFormat.AUTHOR_TEXT,
    val theme: ThemeMode = ThemeMode.SYSTEM,
    val saveHistory: Boolean = true,
    val xApiMode: XApiMode = XApiMode.AUTO,
    val customXApiUrl: String = "",
    val customXApiFormat: XApiFormat = XApiFormat.FXTWITTER,
    val bskyApiMode: BskyApiMode = BskyApiMode.DEFAULT,
    val customBskyApiUrl: String = ""
)

val SedaraJson = Json {
    ignoreUnknownKeys = true
    isLenient = true
    encodeDefaults = true
    prettyPrint = false
}

class SettingsRepository(private val storage: SettingsStorage) {
    private val _settings = MutableStateFlow(AppSettings())
    val settings: StateFlow<AppSettings> = _settings.asStateFlow()

    suspend fun load() {
        val raw = storage.read() ?: return
        val loaded = runCatching { SedaraJson.decodeFromString<AppSettings>(raw) }.getOrNull() ?: return
        _settings.value = loaded
    }

    suspend fun update(transform: (AppSettings) -> AppSettings) {
        val next = transform(_settings.value)
        _settings.value = next
        storage.write(SedaraJson.encodeToString(next))
    }
}
