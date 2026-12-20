package app.sedara

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val Brand = Color(0xFF5B8CFF)
private val BrandDark = Color(0xFF9DBBFF)
private val Accent = Color(0xFF43D6B5)
private val Ink = Color(0xFF0B1020)
private val InkElevated = Color(0xFF131A2E)
private val Mist = Color(0xFFD9E2F2)
private val Paper = Color(0xFFF6F8FC)

private val DarkColors = darkColorScheme(
    primary = BrandDark,
    onPrimary = Color(0xFF071124),
    secondary = Accent,
    onSecondary = Color(0xFF04130F),
    background = Ink,
    onBackground = Color(0xFFE9EEF9),
    surface = InkElevated,
    onSurface = Color(0xFFE9EEF9),
    surfaceVariant = Color(0xFF1C263D),
    onSurfaceVariant = Mist,
    outline = Color(0xFF38445E),
    error = Color(0xFFFFB4AB)
)

private val LightColors = lightColorScheme(
    primary = Color(0xFF2456D8),
    onPrimary = Color.White,
    secondary = Color(0xFF007A63),
    onSecondary = Color.White,
    background = Paper,
    onBackground = Color(0xFF141B2D),
    surface = Color.White,
    onSurface = Color(0xFF141B2D),
    surfaceVariant = Color(0xFFE8EDF7),
    onSurfaceVariant = Color(0xFF3D4960),
    outline = Color(0xFFB8C3D6),
    error = Color(0xFFB3261E)
)

@Composable
fun SedaraTheme(themeMode: ThemeMode, content: @Composable () -> Unit) {
    val dark = when (themeMode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.DARK -> true
        ThemeMode.LIGHT -> false
    }
    MaterialTheme(
        colorScheme = if (dark) DarkColors else LightColors,
        typography = Typography(),
        shapes = Shapes(
            extraSmall = androidx.compose.foundation.shape.RoundedCornerShape(6.dp),
            small = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
            medium = androidx.compose.foundation.shape.RoundedCornerShape(16.dp),
            large = androidx.compose.foundation.shape.RoundedCornerShape(22.dp),
            extraLarge = androidx.compose.foundation.shape.RoundedCornerShape(28.dp)
        ),
        content = content
    )
}
