package app.sedara

import kotlinx.serialization.Serializable

@Serializable
enum class FilenameFormat { AUTHOR_TEXT, TWEET_ID }

private val ILLEGAL_FILENAME_CHARS = setOf(
    '/', '\\', ':', '*', '?', '"', '<', '>', '|'
)

private val WINDOWS_RESERVED_NAMES = setOf(
    "CON", "PRN", "AUX", "NUL",
    "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
    "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"
)

/** Keeps Unicode (including Arabic and emoji), removes filesystem-illegal characters. */
fun sanitizeFilenamePart(value: String, maxLength: Int = 80): String {
    val replaced = buildString(value.length) {
        for (char in value) {
            when {
                char.isISOControl() -> append(' ')
                char in ILLEGAL_FILENAME_CHARS -> append(' ')
                else -> append(char)
            }
        }
    }
    var cleaned = replaced
        .replace(Regex("\\s+"), " ")
        .trim()
        .trim('.', ' ')
        .take(maxLength)

    if (cleaned.isNotEmpty() && cleaned.last().isHighSurrogate()) {
        cleaned = cleaned.dropLast(1)
    }
    cleaned = cleaned.trim('.', ' ')
    if (cleaned.isEmpty()) return ""
    if (cleaned.uppercase() in WINDOWS_RESERVED_NAMES) return "_$cleaned"
    return cleaned
}

fun extensionFor(mimeType: String?, url: String? = null): String {
    val mime = mimeType?.substringBefore(';')?.trim()?.lowercase()
    when (mime) {
        "image/jpeg", "image/jpg" -> return "jpg"
        "image/png" -> return "png"
        "image/webp" -> return "webp"
        "image/gif" -> return "gif"
        "video/mp4" -> return "mp4"
        "video/webm" -> return "webm"
        "video/quicktime" -> return "mov"
    }
    val path = url?.substringBefore('?')?.substringBefore('#')?.lowercase().orEmpty()
    val ext = path.substringAfterLast('.', "")
    return when (ext) {
        "jpeg", "jpg", "png", "webp", "gif", "mp4", "webm", "mov" -> ext
        else -> "bin"
    }
}

/**
 * Produces the human-readable filename shared by the web and native apps:
 * `{Author} - {Text}.{ext}`, or `{Author} - {Text} 1.{ext}` for multiple items.
 * Empty text falls back to `{Author} - {Id}`. Tweet-ID mode uses `{Id}.{ext}`.
 */
fun buildMediaFilename(
    author: String,
    text: String,
    id: String,
    extension: String,
    index: Int = 1,
    multiple: Boolean = false,
    format: FilenameFormat = FilenameFormat.AUTHOR_TEXT,
    fallbackAuthor: String = "Unknown"
): String {
    val safeExt = extension
        .lowercase()
        .filter { it.isLetterOrDigit() }
        .ifEmpty { "bin" }

    val safeId = sanitizeFilenamePart(id, 60).ifEmpty { "media" }
    if (format == FilenameFormat.TWEET_ID) {
        val suffix = if (multiple) " $index" else ""
        return "$safeId$suffix.$safeExt"
    }

    val safeAuthor = sanitizeFilenamePart(author, 60)
        .ifEmpty { sanitizeFilenamePart(fallbackAuthor, 60).ifEmpty { "Unknown" } }
    val safeText = sanitizeFilenamePart(text, 80)
    val base = if (safeText.isEmpty()) {
        "$safeAuthor - $safeId"
    } else {
        "$safeAuthor - $safeText"
    }
    val suffix = if (multiple) " $index" else ""
    return "$base$suffix.$safeExt"
}
