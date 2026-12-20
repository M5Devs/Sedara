package app.sedara

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Folder
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(
    settingsRepo: SettingsRepository,
    historyRepo: HistoryRepository,
    snackbar: SnackbarHostState,
    modifier: Modifier = Modifier
) {
    val strings = LocalStrings.current
    val settings = LocalSettings.current
    val platform = LocalPlatform.current
    val api = LocalApi.current
    val uriHandler = LocalUriHandler.current
    val scope = rememberCoroutineScope()
    var customXUrl by remember(settings.customXApiUrl) { mutableStateOf(settings.customXApiUrl) }
    var customBskyUrl by remember(settings.customBskyApiUrl) { mutableStateOf(settings.customBskyApiUrl) }
    var pendingClear by remember { mutableStateOf(false) }
    var choosingFolder by remember { mutableStateOf(false) }
    var testingX by remember { mutableStateOf(false) }
    var testingBsky by remember { mutableStateOf(false) }

    fun update(transform: (AppSettings) -> AppSettings) {
        scope.launch { settingsRepo.update(transform) }
    }

    fun show(message: String) {
        scope.launch { snackbar.showSnackbar(message) }
    }

    fun validHttps(value: String): Boolean {
        val trimmed = value.trim()
        return trimmed.startsWith("https://", ignoreCase = true) && trimmed.length > 8
    }

    fun testX() {
        val candidate = settings.copy(
            customXApiUrl = customXUrl.trim(),
            customXApiFormat = settings.customXApiFormat
        )
        if (candidate.xApiMode == XApiMode.CUSTOM && !validHttps(candidate.customXApiUrl)) {
            show(strings.httpsRequired)
            return
        }
        scope.launch {
            testingX = true
            try {
                val result = api.testXConnection(candidate)
                show("${strings.connectionOk} · $result")
            } catch (caught: Throwable) {
                show("${strings.connectionFailed}: ${caught.message ?: strings.errorTitle}")
            } finally {
                testingX = false
            }
        }
    }

    fun testBsky() {
        val candidate = settings.copy(customBskyApiUrl = customBskyUrl.trim())
        if (candidate.bskyApiMode == BskyApiMode.CUSTOM && !validHttps(candidate.customBskyApiUrl)) {
            show(strings.httpsRequired)
            return
        }
        scope.launch {
            testingBsky = true
            try {
                val result = api.testBskyConnection(candidate)
                show("${strings.connectionOk} · $result")
            } catch (caught: Throwable) {
                show("${strings.connectionFailed}: ${caught.message ?: strings.errorTitle}")
            } finally {
                testingBsky = false
            }
        }
    }

    LazyColumn(
        modifier = modifier.fillMaxSize().padding(horizontal = 22.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text(strings.settings, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        }
        item {
            SettingsCard(strings.languageLabel) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = settings.language == AppLanguage.EN,
                        onClick = { update { it.copy(language = AppLanguage.EN) } },
                        label = { Text(strings.english) }
                    )
                    FilterChip(
                        selected = settings.language == AppLanguage.AR,
                        onClick = { update { it.copy(language = AppLanguage.AR) } },
                        label = { Text(strings.arabic) }
                    )
                }
                Spacer(Modifier.width(8.dp))
                Text(
                    text = if (settings.language == AppLanguage.AR) "RTL · العربية" else "LTR · English",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        item {
            SettingsCard(strings.theme) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = settings.theme == ThemeMode.SYSTEM,
                        onClick = { update { it.copy(theme = ThemeMode.SYSTEM) } },
                        label = { Text(strings.system) }
                    )
                    FilterChip(
                        selected = settings.theme == ThemeMode.DARK,
                        onClick = { update { it.copy(theme = ThemeMode.DARK) } },
                        label = { Text(strings.dark) }
                    )
                    FilterChip(
                        selected = settings.theme == ThemeMode.LIGHT,
                        onClick = { update { it.copy(theme = ThemeMode.LIGHT) } },
                        label = { Text(strings.light) }
                    )
                }
            }
        }
        item {
            SettingsCard(strings.defaultQuality) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = settings.defaultQuality == QualityPreference.HIGHEST,
                        onClick = { update { it.copy(defaultQuality = QualityPreference.HIGHEST) } },
                        label = { Text(strings.highest) }
                    )
                    FilterChip(
                        selected = settings.defaultQuality == QualityPreference.P720,
                        onClick = { update { it.copy(defaultQuality = QualityPreference.P720) } },
                        label = { Text(strings.p720) }
                    )
                    FilterChip(
                        selected = settings.defaultQuality == QualityPreference.ASK,
                        onClick = { update { it.copy(defaultQuality = QualityPreference.ASK) } },
                        label = { Text(strings.alwaysAsk) }
                    )
                }
                Text(
                    text = if (settings.defaultQuality == QualityPreference.ASK) {
                        strings.chooseQuality
                    } else {
                        strings.autoDownload
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        item {
            SettingsCard(strings.filenameFormat) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = settings.filenameFormat == FilenameFormat.AUTHOR_TEXT,
                        onClick = { update { it.copy(filenameFormat = FilenameFormat.AUTHOR_TEXT) } },
                        label = { Text(strings.authorText) }
                    )
                    FilterChip(
                        selected = settings.filenameFormat == FilenameFormat.TWEET_ID,
                        onClick = { update { it.copy(filenameFormat = FilenameFormat.TWEET_ID) } },
                        label = { Text(strings.tweetId) }
                    )
                }
            }
        }
        item {
            SettingsCard(strings.downloadFolder) {
                Text(
                    text = platform.folderLabel(
                        settings.downloadFolder.ifBlank { platform.defaultDownloadFolder() }
                    ),
                    style = MaterialTheme.typography.bodyMedium
                )
                Text(
                    text = strings.downloadFolderHint,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                OutlinedButton(
                    onClick = {
                        scope.launch {
                            choosingFolder = true
                            try {
                                val selected = platform.pickDownloadFolder(
                                    settings.downloadFolder.ifBlank { platform.defaultDownloadFolder() }
                                )
                                if (selected != null) update { it.copy(downloadFolder = selected) }
                            } finally {
                                choosingFolder = false
                            }
                        }
                    },
                    enabled = !choosingFolder,
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(Icons.Outlined.Folder, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(strings.chooseFolder)
                }
            }
        }
        item {
            SettingsCard(strings.askBeforeDownload) {
                Text(
                    text = strings.askBeforeDownloadDesc,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                SwitchRow(
                    title = strings.autoDownloadImmediately,
                    description = strings.autoDownloadImmediatelyDesc,
                    checked = settings.autoDownloadOnShare,
                    onCheckedChange = { value -> update { it.copy(autoDownloadOnShare = value) } }
                )
                HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.2f))
                SwitchRow(
                    title = strings.autoReadClipboard,
                    description = strings.autoReadClipboardDesc,
                    checked = settings.autoReadClipboard,
                    onCheckedChange = { value -> update { it.copy(autoReadClipboard = value) } }
                )
            }
        }
        item {
            SettingsCard(strings.xProvider) {
                Text(
                    text = strings.xProviderDesc,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                FilterChip(
                    selected = settings.xApiMode == XApiMode.AUTO,
                    onClick = { update { it.copy(xApiMode = XApiMode.AUTO) } },
                    label = { Text(strings.xModeAuto) }
                )
                FilterChip(
                    selected = settings.xApiMode == XApiMode.FXTWITTER,
                    onClick = { update { it.copy(xApiMode = XApiMode.FXTWITTER) } },
                    label = { Text(strings.xModeFx) }
                )
                FilterChip(
                    selected = settings.xApiMode == XApiMode.VXTWITTER,
                    onClick = { update { it.copy(xApiMode = XApiMode.VXTWITTER) } },
                    label = { Text(strings.xModeVx) }
                )
                FilterChip(
                    selected = settings.xApiMode == XApiMode.CUSTOM,
                    onClick = { update { it.copy(xApiMode = XApiMode.CUSTOM) } },
                    label = { Text(strings.xModeCustom) }
                )
                if (settings.xApiMode == XApiMode.CUSTOM) {
                    Text(strings.customXUrl, style = MaterialTheme.typography.labelLarge)
                    OutlinedTextField(
                        value = customXUrl,
                        onValueChange = { customXUrl = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        placeholder = { Text("https://api.example.com") },
                        shape = RoundedCornerShape(12.dp)
                    )
                    Text(strings.xCompatibility, style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(
                            selected = settings.customXApiFormat == XApiFormat.FXTWITTER,
                            onClick = { update { it.copy(customXApiFormat = XApiFormat.FXTWITTER) } },
                            label = { Text(strings.compatFx) }
                        )
                        FilterChip(
                            selected = settings.customXApiFormat == XApiFormat.VXTWITTER,
                            onClick = { update { it.copy(customXApiFormat = XApiFormat.VXTWITTER) } },
                            label = { Text(strings.compatVx) }
                        )
                        FilterChip(
                            selected = settings.customXApiFormat == XApiFormat.SEDARA_UNIFIED,
                            onClick = { update { it.copy(customXApiFormat = XApiFormat.SEDARA_UNIFIED) } },
                            label = { Text(strings.compatUnified) }
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            if (settings.xApiMode == XApiMode.CUSTOM && !validHttps(customXUrl)) {
                                show(strings.httpsRequired)
                            } else {
                                update { it.copy(customXApiUrl = customXUrl.trim()) }
                                show(strings.saved)
                            }
                        },
                        shape = RoundedCornerShape(12.dp)
                    ) { Text(strings.save) }
                    OutlinedButton(
                        onClick = { testX() },
                        enabled = !testingX,
                        shape = RoundedCornerShape(12.dp)
                    ) { Text(if (testingX) strings.testing else strings.testConnection) }
                    TextButton(onClick = {
                        customXUrl = ""
                        update {
                            it.copy(
                                xApiMode = XApiMode.AUTO,
                                customXApiUrl = "",
                                customXApiFormat = XApiFormat.FXTWITTER
                            )
                        }
                    }) { Text(strings.resetDefault) }
                }
            }
        }
        item {
            SettingsCard(strings.bskyProvider) {
                Text(
                    text = strings.bskyProviderDesc,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                FilterChip(
                    selected = settings.bskyApiMode == BskyApiMode.DEFAULT,
                    onClick = { update { it.copy(bskyApiMode = BskyApiMode.DEFAULT) } },
                    label = { Text(strings.bskyDefault) }
                )
                FilterChip(
                    selected = settings.bskyApiMode == BskyApiMode.CUSTOM,
                    onClick = { update { it.copy(bskyApiMode = BskyApiMode.CUSTOM) } },
                    label = { Text(strings.bskyCustom) }
                )
                if (settings.bskyApiMode == BskyApiMode.CUSTOM) {
                    Text(strings.bskyServerUrl, style = MaterialTheme.typography.labelLarge)
                    OutlinedTextField(
                        value = customBskyUrl,
                        onValueChange = { customBskyUrl = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        placeholder = { Text("https://bsky.example.com") },
                        shape = RoundedCornerShape(12.dp)
                    )
                    Text(
                        text = strings.bskyDefaultHint,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            if (settings.bskyApiMode == BskyApiMode.CUSTOM && !validHttps(customBskyUrl)) {
                                show(strings.httpsRequired)
                            } else {
                                update { it.copy(customBskyApiUrl = customBskyUrl.trim()) }
                                show(strings.saved)
                            }
                        },
                        shape = RoundedCornerShape(12.dp)
                    ) { Text(strings.save) }
                    OutlinedButton(
                        onClick = { testBsky() },
                        enabled = !testingBsky,
                        shape = RoundedCornerShape(12.dp)
                    ) { Text(if (testingBsky) strings.testing else strings.testConnection) }
                    TextButton(onClick = {
                        customBskyUrl = ""
                        update { it.copy(bskyApiMode = BskyApiMode.DEFAULT, customBskyApiUrl = "") }
                    }) { Text(strings.resetDefault) }
                }
            }
        }
        item {
            SettingsCard(strings.privacyAdvanced) {
                SwitchRow(
                    title = strings.saveHistory,
                    description = strings.saveHistoryDesc,
                    checked = settings.saveHistory,
                    onCheckedChange = { value -> update { it.copy(saveHistory = value) } }
                )
                OutlinedButton(
                    onClick = { pendingClear = true },
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(Icons.Outlined.Delete, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(strings.clearHistory)
                }
            }
        }
        item {
            SettingsCard(strings.about) {
                Text("Sedara", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(strings.aboutDesc)
                Text(strings.privacyNote, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(strings.openSource, style = MaterialTheme.typography.labelMedium)
                TextButton(onClick = { uriHandler.openUri("https://github.com/M5Devs/Sedara") }) {
                    Icon(Icons.AutoMirrored.Outlined.OpenInNew, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(strings.openGithub)
                }
            }
        }
    }

    if (pendingClear) {
        AlertDialog(
            onDismissRequest = { pendingClear = false },
            title = { Text(strings.clearHistory) },
            text = { Text(strings.clearHistoryBody) },
            confirmButton = {
                Button(onClick = {
                    scope.launch {
                        historyRepo.clear()
                        pendingClear = false
                        snackbar.showSnackbar(strings.historyCleared)
                    }
                }) { Text(strings.clearHistory) }
            },
            dismissButton = {
                TextButton(onClick = { pendingClear = false }) { Text(strings.cancel) }
            }
        )
    }
}

@Composable
private fun SettingsCard(title: String, content: @Composable () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            content()
        }
    }
}

@Composable
private fun SwitchRow(
    title: String,
    description: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Medium)
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
