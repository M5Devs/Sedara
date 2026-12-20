package app.sedara

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ContentPaste
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.launch

@Composable
fun HomeScreen(
    settingsRepo: SettingsRepository,
    historyRepo: HistoryRepository,
    snackbar: SnackbarHostState,
    modifier: Modifier = Modifier
) {
    val strings = LocalStrings.current
    val settings = LocalSettings.current
    val platform = LocalPlatform.current
    val api = LocalApi.current
    val scope = rememberCoroutineScope()
    val sharedUrl by platform.sharedUrl.collectAsState()

    var input by rememberSaveable { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var post by remember { mutableStateOf<PostMedia?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var progress by remember { mutableStateOf<Float?>(null) }
    var activeLabel by remember { mutableStateOf<String?>(null) }
    var sharePost by remember { mutableStateOf<PostMedia?>(null) }
    var initialized by rememberSaveable { mutableStateOf(false) }

    fun showMessage(message: String) {
        scope.launch { snackbar.showSnackbar(message) }
    }

    suspend fun downloadItem(
        currentPost: PostMedia,
        item: MediaItem,
        variant: MediaVariant,
        index: Int,
        folderOverride: String? = null
    ) {
        val ext = extensionFor(variant.mimeType, variant.url)
        val filename = buildMediaFilename(
            author = currentPost.authorName,
            text = currentPost.text,
            id = currentPost.id,
            extension = ext,
            index = index,
            multiple = currentPost.items.size > 1,
            format = settings.filenameFormat,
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
            quality = variantLabel(variant),
            sizeBytes = variant.sizeBytes,
            folder = folderOverride ?: settings.downloadFolder
        )
        try {
            activeLabel = filename
            val result = platform.download(request) { value -> progress = value }
            if (settings.saveHistory) {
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
            showMessage(strings.downloadComplete)
        } catch (caught: Throwable) {
            showMessage(caught.message ?: strings.downloadFailed)
        } finally {
            progress = null
            activeLabel = null
        }
    }

    fun chooseVariant(item: MediaItem): MediaVariant? {
        val sorted = item.variants.sortedWith(
            compareByDescending<MediaVariant> { it.bitrate ?: 0L }
                .thenByDescending { (it.width ?: 0) * (it.height ?: 0) }
        )
        if (sorted.isEmpty()) return null
        return when (settings.defaultQuality) {
            QualityPreference.HIGHEST -> sorted.first()
            QualityPreference.P720 -> {
                val target = sorted.filter { variant ->
                    val smallest = listOfNotNull(variant.width, variant.height).minOrNull() ?: Int.MAX_VALUE
                    smallest <= 720
                }
                target.firstOrNull() ?: sorted.minByOrNull {
                    listOfNotNull(it.width, it.height).minOrNull() ?: Int.MAX_VALUE
                }
            }
            QualityPreference.ASK -> null
        }
    }

    fun autoDownload(currentPost: PostMedia) {
        if (settings.defaultQuality == QualityPreference.ASK) return
        currentPost.items.forEachIndexed { index, item ->
            val variant = chooseVariant(item) ?: return@forEachIndexed
            scope.launch { downloadItem(currentPost, item, variant, index + 1) }
        }
    }

    fun load(value: String, auto: Boolean, share: Boolean = false) {
        val clean = value.trim()
        if (clean.isEmpty()) {
            showMessage(strings.invalidUrl)
            return
        }
        if (parsePostInput(clean) == null) {
            error = strings.invalidUrl
            return
        }
        scope.launch {
            loading = true
            error = null
            post = null
            try {
                val loaded = api.loadPost(clean, settings)
                post = loaded
                if (share) sharePost = loaded
                if (auto) autoDownload(loaded)
            } catch (caught: Throwable) {
                error = caught.message ?: strings.errorTitle
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(settings) {
        if (!initialized) {
            initialized = true
            if (settings.autoReadClipboard) {
                val clip = platform.readClipboard()?.trim()
                if (!clip.isNullOrBlank() && parsePostInput(clip) != null) input = clip
            }
        }
    }

    LaunchedEffect(sharedUrl) {
        val shared = sharedUrl?.trim()
        if (shared.isNullOrBlank()) return@LaunchedEffect
        input = shared
        platform.clearSharedUrl()
        load(shared, auto = settings.autoDownloadOnShare, share = !settings.autoDownloadOnShare)
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 22.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = strings.appName,
                style = MaterialTheme.typography.headlineLarge,
                fontWeight = FontWeight.Black
            )
            Text(
                text = strings.tagline,
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(strings.urlLabel, style = MaterialTheme.typography.labelLarge)
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it; error = null },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text(strings.urlPlaceholder) },
                    minLines = 1,
                    maxLines = 3,
                    leadingIcon = { Icon(Icons.Outlined.Link, contentDescription = null) },
                    shape = RoundedCornerShape(14.dp)
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = {
                            val clip = platform.readClipboard()?.trim()
                            if (clip.isNullOrBlank()) {
                                showMessage(strings.clipboardEmpty)
                            } else {
                                input = clip
                                load(clip, auto = settings.autoDownloadOnShare)
                            }
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Icon(Icons.Outlined.ContentPaste, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(strings.pasteAndDownload)
                    }
                    OutlinedButton(
                        onClick = { load(input, auto = settings.autoDownloadOnShare) },
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text(strings.download)
                    }
                }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(strings.tryExamples, style = MaterialTheme.typography.labelMedium)
                    AssistChip(
                        onClick = {
                            input = "https://x.com/SpaceX/status/1732824684683784516"
                            load(input, auto = false)
                        },
                        label = { Text(strings.xExample) }
                    )
                    AssistChip(
                        onClick = {
                            input = "https://bsky.app/profile/bsky.app/post/3n2m24be4e223"
                            load(input, auto = false)
                        },
                        label = { Text(strings.bskyExample) }
                    )
                }
            }
        }

        if (loading) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                CircularProgressIndicator(modifier = Modifier.size(22.dp), strokeWidth = 2.dp)
                Spacer(Modifier.width(12.dp))
                Text(strings.fetching, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        val currentError = error
        if (currentError != null) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.errorContainer
                )
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(strings.errorTitle, fontWeight = FontWeight.Bold)
                    Text(currentError)
                    TextButton(onClick = { load(input, auto = false) }) { Text(strings.retry) }
                }
            }
        }

        val currentProgress = progress
        if (currentProgress != null) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "${strings.downloadingProgress} ${activeLabel ?: ""}",
                        style = MaterialTheme.typography.bodyMedium
                    )
                    LinearProgressIndicator(
                        progress = { currentProgress.coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        post?.let { currentPost ->
            PostCard(
                post = currentPost,
                onDownload = { item, variant, index ->
                    scope.launch { downloadItem(currentPost, item, variant, index) }
                }
            )
        }

        sharePost?.let { currentPost ->
            ShareDownloadDialog(
                post = currentPost,
                onDismiss = { sharePost = null },
                onFolderChanged = { folder ->
                    scope.launch { settingsRepo.update { it.copy(downloadFolder = folder) } }
                },
                onDownload = { item, variant, index, folder ->
                    scope.launch { downloadItem(currentPost, item, variant, index, folder) }
                }
            )
        }

        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun PostCard(
    post: PostMedia,
    onDownload: (MediaItem, MediaVariant, Int) -> Unit
) {
    val strings = LocalStrings.current
    val settings = LocalSettings.current
    val photos = post.items.filter { it.kind == MediaKind.PHOTO }
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(Modifier.weight(1f)) {
                    Text(post.authorName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(
                        text = "@${post.authorHandle}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Text(
                    text = if (post.platform == PlatformType.BLUESKY) strings.platformBluesky else strings.platformX,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(MaterialTheme.colorScheme.secondaryContainer)
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSecondaryContainer
                )
            }
            if (post.text.isNotBlank()) {
                Text(post.text, style = MaterialTheme.typography.bodyLarge)
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.25f))
            Text(
                text = "${post.items.size} ${if (post.items.size == 1) "item" else "items"}",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            post.items.forEachIndexed { index, item ->
                MediaRow(
                    item = item,
                    index = index + 1,
                    multiple = post.items.size > 1,
                    onDownload = { variant -> onDownload(item, variant, index + 1) }
                )
            }
            if (photos.size > 1) {
                OutlinedButton(
                    onClick = {
                        photos.forEachIndexed { index, photo ->
                            photo.variants.firstOrNull()?.let { onDownload(photo, it, index + 1) }
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Outlined.Download, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(strings.downloadAllPhotos)
                }
            }
        }
    }
}

@Composable
private fun MediaRow(
    item: MediaItem,
    index: Int,
    multiple: Boolean,
    onDownload: (MediaVariant) -> Unit
) {
    val strings = LocalStrings.current
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Column(Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RemoteImage(
                    url = item.thumbnailUrl ?: item.url,
                    contentDescription = kindLabel(strings, item.kind),
                    modifier = Modifier.size(76.dp).clip(RoundedCornerShape(12.dp))
                )
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        text = if (multiple) "${kindLabel(strings, item.kind)} $index" else kindLabel(strings, item.kind),
                        fontWeight = FontWeight.SemiBold
                    )
                    val dimensions = if (item.width != null && item.height != null) "${item.width}×${item.height}" else null
                    if (dimensions != null) {
                        Text(dimensions, style = MaterialTheme.typography.bodySmall)
                    }
                    if (item.durationSeconds != null) {
                        Text(formatDuration(item.durationSeconds), style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            if (item.kind == MediaKind.PHOTO) {
                val variant = item.variants.firstOrNull()
                if (variant != null) {
                    Button(
                        onClick = { onDownload(variant) },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Outlined.Download, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("${strings.download} ${strings.original}")
                    }
                }
            } else {
                Text(strings.chooseQuality, style = MaterialTheme.typography.labelLarge)
                val sorted = item.variants.sortedWith(
                    compareByDescending<MediaVariant> { it.bitrate ?: 0L }
                        .thenByDescending { (it.width ?: 0) * (it.height ?: 0) }
                )
                sorted.forEach { variant ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(variantLabel(variant), fontWeight = FontWeight.Medium)
                            Text(
                                text = "${formatBytes(variant.sizeBytes)} · ${formatBitrate(variant.bitrate)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        OutlinedButton(
                            onClick = { onDownload(variant) },
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(Icons.Outlined.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }
    }
}


private data class ShareChoice(
    val item: MediaItem,
    val variant: MediaVariant,
    val itemIndex: Int,
    val label: String
)

@Composable
fun ShareDownloadDialog(
    post: PostMedia,
    onDismiss: () -> Unit,
    onFolderChanged: (String) -> Unit,
    onDownload: (MediaItem, MediaVariant, Int, String) -> Unit,
    busy: Boolean = false,
    dismissOnDownload: Boolean = true
) {
    val strings = LocalStrings.current
    val settings = LocalSettings.current
    val platform = LocalPlatform.current
    val scope = rememberCoroutineScope()
    var folder by remember(post, settings.downloadFolder) {
        mutableStateOf(settings.downloadFolder.ifBlank { platform.defaultDownloadFolder() })
    }

    val choices = remember(post) {
        buildList {
            post.items.forEachIndexed { index, item ->
                if (item.kind == MediaKind.PHOTO) {
                    item.variants.firstOrNull()?.let { variant ->
                        add(
                            ShareChoice(
                                item = item,
                                variant = variant,
                                itemIndex = index + 1,
                                label = "${kindLabel(strings, item.kind)} ${index + 1} · ${strings.original}"
                            )
                        )
                    }
                } else {
                    item.variants
                        .sortedWith(
                            compareByDescending<MediaVariant> { it.bitrate ?: 0L }
                                .thenByDescending { (it.width ?: 0) * (it.height ?: 0) }
                        )
                        .forEach { variant ->
                            add(
                                ShareChoice(
                                    item = item,
                                    variant = variant,
                                    itemIndex = index + 1,
                                    label = buildString {
                                        if (post.items.size > 1) {
                                            append(kindLabel(strings, item.kind))
                                            append(' ')
                                            append(index + 1)
                                            append(" · ")
                                        }
                                        append(qualityShortLabel(variant))
                                        append(" · ")
                                        append(formatBytes(variant.sizeBytes))
                                    }
                                )
                            )
                        }
                }
            }
        }
    }

    val defaultChoice = remember(choices, settings.defaultQuality) {
        val videoChoices = choices.filter { it.item.kind != MediaKind.PHOTO }
        if (videoChoices.isEmpty()) {
            choices.firstOrNull()
        } else {
            when (settings.defaultQuality) {
                QualityPreference.HIGHEST -> videoChoices.maxWithOrNull(
                    compareBy<ShareChoice> { it.variant.bitrate ?: 0L }
                        .thenBy { (it.variant.width ?: 0) * (it.variant.height ?: 0) }
                )
                QualityPreference.P720, QualityPreference.ASK -> videoChoices.minByOrNull {
                    val smallest = listOfNotNull(it.variant.width, it.variant.height)
                        .minOrNull() ?: 720
                    kotlin.math.abs(smallest - 720)
                }
            } ?: choices.firstOrNull()
        }
    }
    var selected by remember(post, choices) { mutableStateOf(defaultChoice) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
                .widthIn(max = 560.dp),
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 6.dp
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = strings.shareTitle,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Outlined.Close, contentDescription = strings.cancel)
                    }
                }

                val preview = post.items.firstOrNull()
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RemoteImage(
                        url = preview?.thumbnailUrl ?: preview?.url,
                        contentDescription = strings.sharePreview,
                        modifier = Modifier.size(72.dp).clip(RoundedCornerShape(14.dp))
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(post.authorName, fontWeight = FontWeight.SemiBold)
                        Text(
                            text = "@${post.authorHandle} · " +
                                if (post.platform == PlatformType.BLUESKY) strings.platformBluesky else strings.platformX,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (post.text.isNotBlank()) {
                            Text(
                                text = post.text,
                                style = MaterialTheme.typography.bodySmall,
                                maxLines = 2
                            )
                        }
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.2f))
                Text(strings.selectQuality, style = MaterialTheme.typography.labelLarge)
                if (choices.isEmpty()) {
                    Text(strings.noQualities, color = MaterialTheme.colorScheme.error)
                } else {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 270.dp)
                            .verticalScroll(rememberScrollState())
                    ) {
                        choices.forEach { choice ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { selected = choice }
                                    .padding(vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                RadioButton(
                                    selected = selected?.item?.id == choice.item.id &&
                                        selected?.variant?.url == choice.variant.url,
                                    onClick = { selected = choice }
                                )
                                Column(Modifier.weight(1f)) {
                                    Text(choice.label, fontWeight = FontWeight.Medium)
                                    Text(
                                        text = "${formatBitrate(choice.variant.bitrate)} · " +
                                            "${choice.variant.mimeType}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.2f))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(strings.folder, style = MaterialTheme.typography.labelMedium)
                        Text(
                            text = folder,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    TextButton(
                        onClick = {
                            scope.launch {
                                val picked = platform.pickDownloadFolder(folder)
                                if (picked != null) {
                                    folder = picked
                                    onFolderChanged(picked)
                                }
                            }
                        }
                    ) { Text(strings.change) }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    TextButton(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f)
                    ) { Text(strings.cancel) }
                    Button(
                        onClick = {
                            selected?.let {
                                onDownload(it.item, it.variant, it.itemIndex, folder)
                            }
                            if (dismissOnDownload) onDismiss()
                        },
                        enabled = selected != null && !busy,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp)
                    ) { Text(if (busy) strings.downloading else strings.downloadSelected) }
                }
            }
        }
    }
}
