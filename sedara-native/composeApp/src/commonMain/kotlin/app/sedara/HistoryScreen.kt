package app.sedara

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

private enum class HistoryFilter { ALL, VIDEO, PHOTO, GIF }

@Composable
fun HistoryScreen(
    historyRepo: HistoryRepository,
    snackbar: SnackbarHostState,
    modifier: Modifier = Modifier
) {
    val strings = LocalStrings.current
    val settings = LocalSettings.current
    val platform = LocalPlatform.current
    val records by historyRepo.records.collectAsState()
    val scope = rememberCoroutineScope()
    var filter by remember { mutableStateOf(HistoryFilter.ALL) }
    var query by remember { mutableStateOf("") }
    var pendingDelete by remember { mutableStateOf<DownloadRecord?>(null) }
    var busyId by remember { mutableStateOf<String?>(null) }

    val filtered = records.filter { record ->
        val matchesFilter = when (filter) {
            HistoryFilter.ALL -> true
            HistoryFilter.VIDEO -> record.kind == MediaKind.VIDEO
            HistoryFilter.PHOTO -> record.kind == MediaKind.PHOTO
            HistoryFilter.GIF -> record.kind == MediaKind.GIF
        }
        val text = "${record.title} ${record.author} ${record.filename}".lowercase()
        matchesFilter && (query.isBlank() || text.contains(query.lowercase()))
    }

    fun show(message: String) {
        scope.launch { snackbar.showSnackbar(message) }
    }

    fun redownload(record: DownloadRecord) {
        scope.launch {
            busyId = record.id
            try {
                val result = platform.download(
                    DownloadRequest(
                        url = record.mediaUrl,
                        filename = record.filename,
                        mimeType = record.mimeType,
                        kind = record.kind,
                        thumbnailUrl = record.thumbnailUrl,
                        title = record.title,
                        author = record.author,
                        postUrl = record.postUrl,
                        quality = record.quality,
                        sizeBytes = record.sizeBytes,
                        folder = settings.downloadFolder
                    )
                ) { }
                historyRepo.update(
                    record.copy(
                        savedPath = result.savedPath,
                        contentUri = result.contentUri,
                        sizeBytes = result.sizeBytes,
                        createdAt = nowMillis()
                    )
                )
                show(strings.downloadComplete)
            } catch (caught: Throwable) {
                show(caught.message ?: strings.downloadFailed)
            } finally {
                busyId = null
            }
        }
    }

    Column(
        modifier = modifier.fillMaxSize().padding(horizontal = 22.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(strings.history, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            modifier = Modifier.fillMaxWidth(),
            placeholder = { Text(strings.search) },
            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp)
        )
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            FilterChip(
                selected = filter == HistoryFilter.ALL,
                onClick = { filter = HistoryFilter.ALL },
                label = { Text(strings.filterAll) }
            )
            FilterChip(
                selected = filter == HistoryFilter.VIDEO,
                onClick = { filter = HistoryFilter.VIDEO },
                label = { Text(strings.filterVideos) }
            )
            FilterChip(
                selected = filter == HistoryFilter.PHOTO,
                onClick = { filter = HistoryFilter.PHOTO },
                label = { Text(strings.filterPhotos) }
            )
            FilterChip(
                selected = filter == HistoryFilter.GIF,
                onClick = { filter = HistoryFilter.GIF },
                label = { Text(strings.filterGifs) }
            )
        }

        if (filtered.isEmpty()) {
            Column(
                modifier = Modifier.fillMaxSize().padding(top = 48.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = if (records.isEmpty()) strings.historyEmpty else strings.noResults,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = if (records.isEmpty()) strings.historyEmptyBody else strings.search,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(filtered, key = { it.id }) { record ->
                    HistoryCard(
                        record = record,
                        busy = busyId == record.id,
                        onOpen = {
                            if (!platform.open(record)) show(strings.openFileMissing)
                        },
                        onShare = {
                            if (!platform.share(record)) show(strings.shareUnavailable)
                        },
                        onRedownload = { redownload(record) },
                        onDelete = { pendingDelete = record }
                    )
                }
            }
        }
    }

    val deleteTarget = pendingDelete
    if (deleteTarget != null) {
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text(strings.confirmDelete) },
            text = { Text(strings.deleteBody) },
            confirmButton = {
                Button(onClick = {
                    platform.delete(deleteTarget)
                    scope.launch { historyRepo.remove(deleteTarget.id) }
                    pendingDelete = null
                }) { Text(strings.delete) }
            },
            dismissButton = {
                TextButton(onClick = { pendingDelete = null }) { Text(strings.cancel) }
            }
        )
    }
}

@Composable
private fun HistoryCard(
    record: DownloadRecord,
    busy: Boolean,
    onOpen: () -> Unit,
    onShare: () -> Unit,
    onRedownload: () -> Unit,
    onDelete: () -> Unit
) {
    val strings = LocalStrings.current
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RemoteImage(
                    url = record.thumbnailUrl,
                    contentDescription = record.title,
                    modifier = Modifier.size(84.dp).clip(RoundedCornerShape(12.dp))
                )
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(
                        text = record.title.ifBlank { record.filename },
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 2
                    )
                    Text(
                        text = record.author,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(kindLabel(strings, record.kind), style = MaterialTheme.typography.labelSmall)
                        record.quality?.let {
                            Text(it, style = MaterialTheme.typography.labelSmall)
                        }
                        Text(formatBytes(record.sizeBytes), style = MaterialTheme.typography.labelSmall)
                    }
                    Text(
                        text = formatTimestamp(record.createdAt),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                TextButton(onClick = onOpen) {
                    Icon(Icons.AutoMirrored.Outlined.OpenInNew, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(strings.open)
                }
                TextButton(onClick = onShare) {
                    Icon(Icons.Outlined.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(strings.share)
                }
                TextButton(onClick = onRedownload, enabled = !busy) {
                    Icon(Icons.Outlined.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(strings.redownload)
                }
                TextButton(onClick = onDelete) {
                    Icon(Icons.Outlined.Delete, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(strings.delete)
                }
            }
        }
    }
}
