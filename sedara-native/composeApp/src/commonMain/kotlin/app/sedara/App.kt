package app.sedara

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp

private enum class Screen(val labelKey: String) {
    HOME("home"),
    HISTORY("history"),
    SETTINGS("settings")
}

@Composable
fun SedaraApp(
    platform: PlatformServices,
    settingsStorage: SettingsStorage,
    historyStorage: HistoryStorage
) {
    val settingsRepo = remember { SettingsRepository(settingsStorage) }
    val historyRepo = remember { HistoryRepository(historyStorage) }
    val api = remember { SedaraApi() }
    val settings by settingsRepo.settings.collectAsState()

    LaunchedEffect(Unit) {
        settingsRepo.load()
        historyRepo.load()
    }

    val strings = remember(settings.language) { Strings(settings.language) }
    val direction = if (settings.language == AppLanguage.AR) LayoutDirection.Rtl else LayoutDirection.Ltr

    CompositionLocalProvider(
        LocalApi provides api,
        LocalPlatform provides platform,
        LocalStrings provides strings,
        LocalSettings provides settings,
        LocalLayoutDirection provides direction
    ) {
        SedaraTheme(settings.theme) {
            AppShell(settingsRepo = settingsRepo, historyRepo = historyRepo)
        }
    }
}

@Composable
private fun AppShell(
    settingsRepo: SettingsRepository,
    historyRepo: HistoryRepository
) {
    val strings = LocalStrings.current
    var screenName by rememberSaveable { mutableStateOf(Screen.HOME.name) }
    val screen = Screen.entries.firstOrNull { it.name == screenName } ?: Screen.HOME
    val snackbar = remember { SnackbarHostState() }

    fun setScreen(next: Screen) {
        screenName = next.name
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val wide = maxWidth >= 840.dp
        if (wide) {
            Row(Modifier.fillMaxSize()) {
                NavigationRail(
                    modifier = Modifier.width(92.dp),
                    containerColor = MaterialTheme.colorScheme.surface
                ) {
                    NavigationRailItem(
                        selected = screen == Screen.HOME,
                        onClick = { setScreen(Screen.HOME) },
                        icon = { Icon(Icons.Outlined.Home, contentDescription = strings.home) },
                        label = { Text(strings.home) }
                    )
                    NavigationRailItem(
                        selected = screen == Screen.HISTORY,
                        onClick = { setScreen(Screen.HISTORY) },
                        icon = { Icon(Icons.Outlined.History, contentDescription = strings.history) },
                        label = { Text(strings.history) }
                    )
                    NavigationRailItem(
                        selected = screen == Screen.SETTINGS,
                        onClick = { setScreen(Screen.SETTINGS) },
                        icon = { Icon(Icons.Outlined.Settings, contentDescription = strings.settings) },
                        label = { Text(strings.settings) }
                    )
                }
                ScreenContent(
                    screen = screen,
                    settingsRepo = settingsRepo,
                    historyRepo = historyRepo,
                    snackbar = snackbar,
                    modifier = Modifier.weight(1f)
                )
            }
        } else {
            Scaffold(
                snackbarHost = { SnackbarHost(snackbar) },
                bottomBar = {
                    NavigationBar {
                        NavBarItem(Screen.HOME, screen, strings.home, Icons.Outlined.Home, ::setScreen)
                        NavBarItem(Screen.HISTORY, screen, strings.history, Icons.Outlined.History, ::setScreen)
                        NavBarItem(Screen.SETTINGS, screen, strings.settings, Icons.Outlined.Settings, ::setScreen)
                    }
                }
            ) { padding ->
                ScreenContent(
                    screen = screen,
                    settingsRepo = settingsRepo,
                    historyRepo = historyRepo,
                    snackbar = snackbar,
                    modifier = Modifier.padding(padding)
                )
            }
        }
    }
}

@Composable
private fun RowScope.NavBarItem(
    item: Screen,
    current: Screen,
    label: String,
    icon: ImageVector,
    onSelect: (Screen) -> Unit
) {
    NavigationBarItem(
        selected = item == current,
        onClick = { onSelect(item) },
        icon = { Icon(icon, contentDescription = label) },
        label = { Text(label) }
    )
}

@Composable
private fun ScreenContent(
    screen: Screen,
    settingsRepo: SettingsRepository,
    historyRepo: HistoryRepository,
    snackbar: SnackbarHostState,
    modifier: Modifier = Modifier
) {
    when (screen) {
        Screen.HOME -> HomeScreen(
            settingsRepo = settingsRepo,
            historyRepo = historyRepo,
            snackbar = snackbar,
            modifier = modifier
        )
        Screen.HISTORY -> HistoryScreen(
            historyRepo = historyRepo,
            snackbar = snackbar,
            modifier = modifier
        )
        Screen.SETTINGS -> SettingsScreen(
            settingsRepo = settingsRepo,
            historyRepo = historyRepo,
            snackbar = snackbar,
            modifier = modifier
        )
    }
}
