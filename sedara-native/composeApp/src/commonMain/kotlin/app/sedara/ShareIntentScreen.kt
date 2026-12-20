package app.sedara

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

/**
 * Share-sheet entry point. On Android this is hosted by a transparent activity so the
 * confirmation dialog appears over the app the user shared from.
 */
@Composable
fun ShareIntentScreen(
    url: String,
    platform: PlatformServices,
    settingsStorage: SettingsStorage,
    historyStorage: HistoryStorage,
    onDone: () -> Unit
) {
    val settingsRepo = remember { SettingsRepository(settingsStorage) }
    val historyRepo = remember { HistoryRepository(historyStorage) }
    val api = remember { SedaraApi() }
    val scope = rememberCoroutineScope()
    val settings by settingsRepo.settings.collectAsState()
    val strings = remember(settings.language) { Strings(settings.language) }

    var post by remember { mutableStateOf<PostMedia?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    var downloading by remember { mutableStateOf(false) }

    suspend fun downloadOne(
        currentPost: PostMedia,
        item: MediaItem,
        variant: MediaVariant,
        index: Int,
        folder: String,
        prefs: AppSettings
    ) {
        val ext = extensionFor(variant.mimeType, variant.url)
        val filename = buildMediaFilename(
            author = currentPost.authorName,
            text = currentPost.text,
            id = currentPost.id,
            extension = ext,
            index = index,
            multiple = currentPost.items.size > 1,
            format = prefs.filenameFormat,
            fallbackAuthor = currentPost.authorHandle
        )
        val request = DownloadRequest(
            url = variant.url,
            filename = filename,
            mimeType = variant.mimeType,
            kind = item.kind,
            thumbnailUrl = item.thumbnailUrl ?: item.url,
            title = currentPost.text.ifBlank { currentPost.id },
            author = currentPost.authorName,
            postUrl = currentPost.url,
            quality = qualityShortLabel(variant),
            sizeBytes = variant.sizeBytes,
            folder = folder
        )
        val result = platform.download(request) { }
        if (prefs.saveHistory) {
            historyRepo.add(
                DownloadRecord(
                    id = "${currentPost.id}-${item.id}-${nowMillis()}",
                    postUrl = currentPost.url,
                    mediaUrl = variant.url,
                    thumbnailUrl = item.thumbnailUrl ?: item.url,
                    title = request.title,
                    author = currentPost.authorName,
                    kind = item.kind,
                    quality = request.quality,
                    sizeBytes = result.sizeBytes,
                    mimeType = result.mimeType,
                    filename = result.displayName,
                    savedPath = result.savedPath,
                    contentUri = result.contentUri,
                    createdAt = nowMillis()
                )
            )
        }
    }

    fun preferredVariant(item: MediaItem, prefs: AppSettings): MediaVariant? {
        val sorted = item.variants.sortedWith(
            compareByDescending<MediaVariant> { it.bitrate ?: 0L }
                .thenByDescending { (it.width ?: 0) * (it.height ?: 0) }
        )
        if (sorted.isEmpty()) return null
        return when (prefs.defaultQuality) {
            QualityPreference.HIGHEST -> sorted.first()
            QualityPreference.P720, QualityPreference.ASK -> {
                val near720 = sorted.minByOrNull { variant ->
                    val smallest = listOfNotNull(variant.width, variant.height).minOrNull() ?: 720
                    kotlin.math.abs(smallest - 720)
                }
                near720 ?: sorted.first()
            }
        }
    }

    LaunchedEffect(url) {
        settingsRepo.load()
        historyRepo.load()
        loading = true
        try {
            val loaded = api.loadPost(url, settingsRepo.settings.value)
            if (settingsRepo.settings.value.autoDownloadOnShare) {
                val prefs = settingsRepo.settings.value
                val folder = prefs.downloadFolder.ifBlank { platform.defaultDownloadFolder() }
                loaded.items.forEachIndexed { index, item ->
                    val variant = preferredVariant(item, prefs) ?: return@forEachIndexed
                    downloadOne(loaded, item, variant, index + 1, folder, prefs)
                }
                onDone()
            } else {
                post = loaded
            }
        } catch (caught: Throwable) {
            error = caught.message ?: strings.errorTitle
        } finally {
            loading = false
        }
    }

    CompositionLocalProvider(
        LocalApi provides api,
        LocalPlatform provides platform,
        LocalStrings provides strings,
        LocalSettings provides settings
    ) {
        SedaraTheme(settings.theme) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                when {
                    loading -> Surface(
                        modifier = Modifier.widthIn(max = 240.dp),
                        shape = RoundedCornerShape(20.dp),
                        color = MaterialTheme.colorScheme.surface,
                        tonalElevation = 6.dp
                    ) {
                        Box(Modifier.padding(28.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator()
                        }
                    }

                    post != null -> ShareDownloadDialog(
                        post = post!!,
                        onDismiss = onDone,
                        onFolderChanged = { folder ->
                            scope.launch { settingsRepo.update { it.copy(downloadFolder = folder) } }
                        },
                        onDownload = { item, variant, index, folder ->
                            if (!downloading) {
                                downloading = true
                                scope.launch {
                                    try {
                                        downloadOne(post!!, item, variant, index, folder, settingsRepo.settings.value)
                                        onDone()
                                    } catch (caught: Throwable) {
                                        error = caught.message ?: strings.downloadFailed
                                    } finally {
                                        downloading = false
                                    }
                                }
                            }
                        },
                        busy = downloading,
                        dismissOnDownload = false
                    )
                }

                error?.let { message ->
                    AlertDialog(
                        onDismissRequest = onDone,
                        title = { Text(strings.errorTitle) },
                        text = { Text(message) },
                        confirmButton = {
                            Button(onClick = onDone) { Text(strings.cancel) }
                        }
                    )
                }
            }
        }
    }
}
