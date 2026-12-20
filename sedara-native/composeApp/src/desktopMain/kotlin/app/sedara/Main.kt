package app.sedara

import androidx.compose.runtime.remember
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState

fun main() = application {
    val platform = remember { DesktopPlatform() }
    Window(
        onCloseRequest = ::exitApplication,
        title = "Sedara",
        state = rememberWindowState(width = 1120.dp, height = 820.dp)
    ) {
        SedaraApp(
            platform = platform,
            settingsStorage = DesktopSettingsStorage(),
            historyStorage = DesktopHistoryStorage()
        )
    }
}
