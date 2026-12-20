package app.sedara

import kotlinx.datetime.Clock
import kotlinx.datetime.Instant
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime
import kotlin.math.roundToInt

fun nowMillis(): Long = Clock.System.now().toEpochMilliseconds()

fun formatBytes(bytes: Long?): String {
    if (bytes == null || bytes <= 0) return "—"
    val units = listOf("B", "KB", "MB", "GB", "TB")
    var value = bytes.toDouble()
    var index = 0
    while (value >= 1024 && index < units.lastIndex) {
        value /= 1024
        index += 1
    }
    val rounded = (value * 10).roundToInt() / 10.0
    val text = if (rounded == rounded.toInt().toDouble()) rounded.toInt().toString() else rounded.toString()
    return "$text ${units[index]}"
}

fun formatBitrate(bitrate: Long?): String {
    if (bitrate == null || bitrate <= 0) return "—"
    return "${(bitrate / 1000.0).roundToInt()} kbps"
}

fun formatDuration(seconds: Double?): String {
    if (seconds == null || seconds <= 0) return "—"
    val total = seconds.roundToInt()
    val minutes = total / 60
    val remaining = total % 60
    return "$minutes:${remaining.toString().padStart(2, '0')}"
}

fun formatTimestamp(epochMs: Long): String {
    if (epochMs <= 0) return "—"
    val dateTime = Instant.fromEpochMilliseconds(epochMs)
        .toLocalDateTime(TimeZone.currentSystemDefault())
    val month = dateTime.monthNumber.toString().padStart(2, '0')
    val day = dateTime.dayOfMonth.toString().padStart(2, '0')
    val hour = dateTime.hour.toString().padStart(2, '0')
    val minute = dateTime.minute.toString().padStart(2, '0')
    return "${dateTime.year}-$month-$day $hour:$minute"
}

fun variantLabel(variant: MediaVariant): String {
    if (variant.width != null && variant.height != null) {
        return "${variant.width}×${variant.height}"
    }
    if (variant.width != null) return "${variant.width}px"
    return "Original"
}

fun qualityShortLabel(variant: MediaVariant): String {
    val width = variant.width
    val height = variant.height
    if (width != null && height != null) return "${minOf(width, height)}p"
    if (width != null) return "${width}p"
    return "Original"
}

fun kindLabel(strings: Strings, kind: MediaKind): String = when (kind) {
    MediaKind.PHOTO -> strings.photos
    MediaKind.VIDEO -> strings.videos
    MediaKind.GIF -> strings.gifs
}
