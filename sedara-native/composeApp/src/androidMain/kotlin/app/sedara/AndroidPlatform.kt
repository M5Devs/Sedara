package app.sedara

import android.Manifest
import android.app.AlertDialog
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.activity.ComponentActivity
import androidx.core.content.FileProvider
import io.ktor.client.HttpClient
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsChannel
import io.ktor.http.HttpHeaders
import io.ktor.http.isSuccess
import io.ktor.utils.io.readAvailable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream
import kotlin.coroutines.resume

class AndroidPlatform(private val activity: ComponentActivity) : PlatformServices {
    private val context: Context = activity.applicationContext
    private val client: HttpClient by lazy { createPlatformHttpClient() }
    private val _sharedUrl = MutableStateFlow<String?>(null)
    override val sharedUrl: StateFlow<String?> = _sharedUrl.asStateFlow()

    fun acceptIntent(intent: Intent?) {
        if (intent == null) return
        when (intent.action) {
            Intent.ACTION_SEND -> {
                val text = intent.getStringExtra(Intent.EXTRA_TEXT)
                _sharedUrl.value = extractPostUrl(text.orEmpty())
            }

            Intent.ACTION_VIEW -> {
                val value = intent.data?.toString()
                if (value != null && parsePostInput(value) != null) {
                    _sharedUrl.value = value
                }
            }
        }
    }

    override fun readClipboard(): String? {
        return runCatching {
            val manager = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clip = manager.primaryClip ?: return null
            if (clip.itemCount == 0) return null
            clip.getItemAt(0).coerceToText(context)?.toString()?.trim()
        }.getOrNull()
    }

    override suspend fun pickDownloadFolder(current: String): String? {
        return suspendCancellableCoroutine { continuation ->
            activity.runOnUiThread {
                val options = arrayOf("Downloads/Sedara", "Movies/Sedara")
                var selected = if (current.contains("Movies", ignoreCase = true)) 1 else 0
                AlertDialog.Builder(activity)
                    .setTitle("Download folder")
                    .setSingleChoiceItems(options, selected) { _, which -> selected = which }
                    .setPositiveButton("Choose") { _, _ ->
                        if (continuation.isActive) continuation.resume(options[selected])
                    }
                    .setNegativeButton("Cancel") { _, _ ->
                        if (continuation.isActive) continuation.resume(null)
                    }
                    .setOnCancelListener {
                        if (continuation.isActive) continuation.resume(null)
                    }
                    .show()
            }
        }
    }

    override fun defaultDownloadFolder(): String = "Downloads/Sedara"

    override fun folderLabel(path: String): String = path

    override suspend fun download(
        request: DownloadRequest,
        onProgress: (Float) -> Unit
    ): DownloadResult = withContext(Dispatchers.IO) {
        val isImage = request.kind == MediaKind.PHOTO || request.mimeType.startsWith("image/")
        val notificationId = (System.currentTimeMillis() and 0x7fffffff).toInt()
        ensureNotificationChannel()
        postNotification(notificationId, request.filename, 0f, false, null, request.mimeType)

        val response = client.get(request.url) {
            header(HttpHeaders.Accept, "*/*")
        }
        if (!response.status.isSuccess()) {
            throw IllegalStateException("Download failed (HTTP ${response.status.value}).")
        }
        val total = response.headers[HttpHeaders.ContentLength]?.toLongOrNull()
        var insertedUri: Uri? = null
        var targetFile: File? = null
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = context.contentResolver
                val collection = if (isImage) {
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                } else {
                    MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                }
                val relative = relativePath(request)
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, request.filename)
                    put(MediaStore.MediaColumns.MIME_TYPE, request.mimeType)
                    put(MediaStore.MediaColumns.RELATIVE_PATH, relative)
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val uri = resolver.insert(collection, values)
                    ?: throw IllegalStateException("MediaStore could not create a download entry.")
                insertedUri = uri
                val output = resolver.openOutputStream(uri)
                    ?: throw IllegalStateException("MediaStore could not open the destination.")
                val bytes = output.use { streamToFile(response, it, total, onProgress, notificationId, request) }
                val complete = ContentValues().apply {
                    put(MediaStore.MediaColumns.IS_PENDING, 0)
                }
                resolver.update(uri, complete, null, null)
                postNotification(notificationId, request.filename, 1f, true, uri, request.mimeType)
                return@withContext DownloadResult(
                    contentUri = uri.toString(),
                    displayName = request.filename,
                    mimeType = request.mimeType,
                    sizeBytes = bytes
                )
            } else {
                @Suppress("DEPRECATION")
                val base = Environment.getExternalStoragePublicDirectory(
                    if (request.folder.orEmpty().contains("Movies", ignoreCase = true)) {
                        Environment.DIRECTORY_MOVIES
                    } else {
                        Environment.DIRECTORY_DOWNLOADS
                    }
                )
                val folder = File(base, "Sedara").apply { mkdirs() }
                val target = uniqueFile(folder, request.filename)
                targetFile = target
                val bytes = FileOutputStream(target).use { output ->
                    streamToFile(response, output, total, onProgress, notificationId, request)
                }
                MediaScannerConnection.scanFile(
                    context,
                    arrayOf(target.absolutePath),
                    arrayOf(request.mimeType),
                    null
                )
                postNotification(notificationId, request.filename, 1f, true, null, request.mimeType)
                return@withContext DownloadResult(
                    savedPath = target.absolutePath,
                    displayName = target.name,
                    mimeType = request.mimeType,
                    sizeBytes = bytes
                )
            }
        } catch (error: Throwable) {
            insertedUri?.let { runCatching { context.contentResolver.delete(it, null, null) } }
            targetFile?.delete()
            postNotification(notificationId, request.filename, 0f, false, null, request.mimeType)
            throw error
        }
    }

    private suspend fun streamToFile(
        response: HttpResponse,
        output: OutputStream,
        total: Long?,
        onProgress: (Float) -> Unit,
        notificationId: Int,
        request: DownloadRequest
    ): Long {
        val channel = response.bodyAsChannel()
        val buffer = ByteArray(64 * 1024)
        var downloaded = 0L
        var lastNotification = 0L
        while (true) {
            val read = channel.readAvailable(buffer, 0, buffer.size)
            if (read == -1) break
            if (read > 0) {
                output.write(buffer, 0, read)
                downloaded += read
                val progress = if (total != null && total > 0) {
                    (downloaded.toDouble() / total).toFloat().coerceIn(0f, 0.99f)
                } else {
                    0f
                }
                onProgress(progress)
                val now = System.currentTimeMillis()
                if (now - lastNotification > 250) {
                    postNotification(notificationId, request.filename, progress, false, null, request.mimeType)
                    lastNotification = now
                }
            }
        }
        output.flush()
        return downloaded
    }

    private fun relativePath(request: DownloadRequest): String {
        val preferred = request.folder.orEmpty()
        if (preferred.contains("Movies", ignoreCase = true)) {
            return "${Environment.DIRECTORY_MOVIES}/Sedara"
        }
        return "${Environment.DIRECTORY_DOWNLOADS}/Sedara"
    }

    private fun uniqueFile(folder: File, filename: String): File {
        val base = filename.substringBeforeLast('.', filename)
        val ext = filename.substringAfterLast('.', "")
        var candidate = File(folder, filename)
        var index = 1
        while (candidate.exists()) {
            val name = if (ext.isBlank()) "$base ($index)" else "$base ($index).$ext"
            candidate = File(folder, name)
            index += 1
        }
        return candidate
    }

    override fun open(record: DownloadRecord): Boolean {
        val uri = uriFor(record) ?: return false
        return runCatching {
            val intent = Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, record.mimeType)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(Intent.createChooser(intent, "Open with"))
            true
        }.getOrDefault(false)
    }

    override fun share(record: DownloadRecord): Boolean {
        val uri = uriFor(record) ?: return false
        return runCatching {
            val intent = Intent(Intent.ACTION_SEND)
                .setType(record.mimeType)
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            activity.startActivity(Intent.createChooser(intent, "Share"))
            true
        }.getOrDefault(false)
    }

    override fun delete(record: DownloadRecord): Boolean {
        val uri = record.contentUri?.let { runCatching { Uri.parse(it) }.getOrNull() }
        if (uri != null) {
            return runCatching { context.contentResolver.delete(uri, null, null) > 0 }.getOrDefault(false)
        }
        val path = record.savedPath ?: return false
        return File(path).delete()
    }

    override fun clearSharedUrl() {
        _sharedUrl.value = null
    }

    private fun uriFor(record: DownloadRecord): Uri? {
        record.contentUri?.let { return Uri.parse(it) }
        val path = record.savedPath ?: return null
        val file = File(path)
        if (!file.exists()) return null
        return runCatching {
            FileProvider.getUriForFile(context, "${context.packageName}.files", file)
        }.getOrNull()
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Sedara downloads", NotificationManager.IMPORTANCE_LOW)
                    .apply { description = "Media download progress" }
            )
        }
    }

    private fun postNotification(
        id: Int,
        filename: String,
        progress: Float,
        done: Boolean,
        uri: Uri?,
        mimeType: String
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(context, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context)
        }
        builder
            .setSmallIcon(
                if (done) android.R.drawable.stat_sys_download_done
                else android.R.drawable.stat_sys_download
            )
            .setContentTitle("Sedara")
            .setContentText(if (done) "Saved: $filename" else "Downloading: $filename")
            .setOnlyAlertOnce(true)
            .setOngoing(!done)
            .setAutoCancel(done)

        if (done) {
            builder.setProgress(0, 0, false)
        } else {
            builder.setProgress(100, (progress * 100).toInt().coerceIn(0, 100), false)
        }

        if (uri != null) {
            val view = Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, mimeType)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            builder.setContentIntent(PendingIntent.getActivity(context, id, view, flags))
        }
        runCatching { manager.notify(id, builder.build()) }
    }

    companion object {
        private const val CHANNEL_ID = "sedara_downloads"
    }
}
