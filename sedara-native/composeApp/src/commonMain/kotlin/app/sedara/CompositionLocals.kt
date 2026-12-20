package app.sedara

import androidx.compose.runtime.staticCompositionLocalOf

val LocalApi = staticCompositionLocalOf<SedaraApi> { error("SedaraApi is not provided") }
val LocalPlatform = staticCompositionLocalOf<PlatformServices> { error("PlatformServices is not provided") }
val LocalStrings = staticCompositionLocalOf<Strings> { Strings(AppLanguage.EN) }
val LocalSettings = staticCompositionLocalOf<AppSettings> { AppSettings() }
