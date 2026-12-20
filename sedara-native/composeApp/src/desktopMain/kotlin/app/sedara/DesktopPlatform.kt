package app.sedara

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
import kotlinx.coroutines.withContext
import java.awt.Desktop
import java.awt.Toolkit
import java.awt.datatransfer.StringSelection
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream
import javax.swing.JFileChooser

class DesktopPlatform : PlatformServices {
    private val client: HttpClient by lazy { createPlatformHttpClient() }
    private val _sharedUrl = MutableStateFlow<String?>(null)
    override val sharedUrl: StateFlow<String?> = _sharedUrl.asStateFlow()

    override fun readClipboard(): String? {
        return runCatching {
            val clipboard = Toolkit.getDefaultToolkit().systemClipboard
            val contents = clipboard.getData(java.awt.datatransfer.DataFlavor.stringFlavor)
            (contents as? String)?.trim()
        }.getOrNull()
    }

    override suspend fun pickDownloadFolder(current: String): String? {
        val chooser = JFileChooser().apply {
            dialogTitle = "Choose a Sedara download folder"
            fileSelectionMode = JFileChooser.DIRECTORIES_ONLY
            val initial = current.takeIf { it.isNotBlank() }?.let { File(it) }
            if (initial?.isDirectory == true) currentDirectory = initial
        }
        return if (chooser.showOpenDialog(null) == JFileChooser.APPROVE_OPTION) {
            chooser.selectedFile?.absolutePath
        } else {
            null
        }
    }

    override fun defaultDownloadFolder(): String {
        return File(System.getProperty("user.home"), "Downloads/Sedara").absolutePath
    }

    override fun folderLabel(path: String): String = path

    override suspend fun download(
        request: DownloadRequest,
        onProgress: (Float) -> Unit
    ): DownloadResult = withContext(Dispatchers.IO) {
        val folder = resolveFolder(request.folder)
        if (!folder.exists() && !folder.mkdirs()) {
            throw IllegalStateException("Could not create the download folder.")
        }
        val target = uniqueFile(folder, request.filename)
        val response = client.get(request.url) {
            header(HttpHeaders.Accept, "*/*")
        }
        if (!response.status.isSuccess()) {
            throw IllegalStateException("Download failed (HTTP ${response.status.value}).")
        }
        val total = response.headers[HttpHeaders.ContentLength]?.toLongOrNull()
        try {
            val bytes = FileOutputStream(target).use { output ->
                streamToFile(response, output, total, onProgress)
            }
            onProgress(1f)
            DownloadResult(
                savedPath = target.absolutePath,
                displayName = target.name,
                mimeType = request.mimeType,
                sizeBytes = bytes
            )
        } catch (error: Throwable) {
            target.delete()
            throw error
        }
    }

    private suspend fun streamToFile(
        response: HttpResponse,
        output: OutputStream,
        total: Long?,
        onProgress: (Float) -> Unit
    ): Long {
        val channel = response.bodyAsChannel()
        val buffer = ByteArray(64 * 1024)
        var downloaded = 0L
        while (true) {
            val read = channel.readAvailable(buffer, 0, buffer.size)
            if (read == -1) break
            if (read > 0) {
                output.write(buffer, 0, read)
                downloaded += read
                if (total != null && total > 0) {
                    onProgress((downloaded.toDouble() / total).toFloat().coerceIn(0f, 0.99f))
                }
            }
        }
        output.flush()
        return downloaded
    }

    private fun resolveFolder(folder: String?): File {
        val value = folder?.takeIf { it.isNotBlank() } ?: defaultDownloadFolder()
        val file = File(value)
        return if (file.isAbsolute) file else File(System.getProperty("user.home"), value)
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
        val path = record.savedPath ?: return false
        val file = File(path)
        if (!file.exists()) return false
        return runCatching {
            if (Desktop.isDesktopSupported()) {
                Desktop.getDesktop().open(file)
                true
            } else {
                false
            }
        }.getOrDefault(false)
    }

    override fun share(record: DownloadRecord): Boolean {
        val path = record.savedPath ?: return false
        val file = File(path)
        if (!file.exists()) return false
        return runCatching {
            Toolkit.getDefaultToolkit().systemClipboard.setContents(
                StringSelection(file.absolutePath),
                null
            )
            true
        }.getOrDefault(false)
    }

    override fun delete(record: DownloadRecord): Boolean {
        val path = record.savedPath ?: return false
        return File(path).delete()
    }

    override fun clearSharedUrl() {
        _sharedUrl.value = null
    }
}
