package app.sedara

import kotlinx.serialization.Serializable

@Serializable
enum class PlatformType { X, BLUESKY }

@Serializable
enum class MediaKind { PHOTO, VIDEO, GIF }

@Serializable
data class MediaVariant(
    val url: String,
    val width: Int? = null,
    val height: Int? = null,
    val bitrate: Long? = null,
    val sizeBytes: Long? = null,
    val mimeType: String = "video/mp4"
)

@Serializable
data class MediaItem(
    val id: String,
    val kind: MediaKind,
    val url: String,
    val thumbnailUrl: String? = null,
    val width: Int? = null,
    val height: Int? = null,
    val durationSeconds: Double? = null,
    val mimeType: String = "application/octet-stream",
    val variants: List<MediaVariant> = emptyList()
) {
    val bestVariant: MediaVariant?
        get() = variants.maxWithOrNull(
            compareBy<MediaVariant> { it.bitrate ?: 0L }
                .thenBy { (it.width ?: 0) * (it.height ?: 0) }
        )
}

@Serializable
data class PostMedia(
    val platform: PlatformType,
    val id: String,
    val url: String,
    val authorName: String,
    val authorHandle: String,
    val text: String,
    val createdAtEpochMs: Long? = null,
    val items: List<MediaItem>
)

@Serializable
data class DownloadRecord(
    val id: String,
    val postUrl: String,
    val mediaUrl: String,
    val thumbnailUrl: String? = null,
    val title: String,
    val author: String,
    val kind: MediaKind,
    val quality: String? = null,
    val sizeBytes: Long? = null,
    val mimeType: String,
    val filename: String,
    val savedPath: String? = null,
    val contentUri: String? = null,
    val createdAt: Long = 0L
)

data class DownloadRequest(
    val url: String,
    val filename: String,
    val mimeType: String,
    val kind: MediaKind,
    val thumbnailUrl: String? = null,
    val title: String,
    val author: String,
    val postUrl: String,
    val quality: String? = null,
    val sizeBytes: Long? = null,
    val folder: String? = null
)

data class DownloadResult(
    val savedPath: String? = null,
    val contentUri: String? = null,
    val displayName: String,
    val mimeType: String,
    val sizeBytes: Long
)

interface SettingsStorage {
    suspend fun read(): String?
    suspend fun write(value: String)
}

interface HistoryStorage {
    suspend fun read(): String?
    suspend fun write(value: String)
}

interface PlatformServices {
    val sharedUrl: kotlinx.coroutines.flow.StateFlow<String?>
    fun readClipboard(): String?
    suspend fun pickDownloadFolder(current: String): String?
    fun defaultDownloadFolder(): String
    fun folderLabel(path: String): String
    suspend fun download(request: DownloadRequest, onProgress: (Float) -> Unit): DownloadResult
    fun open(record: DownloadRecord): Boolean
    fun share(record: DownloadRecord): Boolean
    fun delete(record: DownloadRecord): Boolean
    fun clearSharedUrl()
}
