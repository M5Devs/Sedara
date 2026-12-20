package app.sedara

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse

class SettingsTest {
    @Test
    fun defaultsAskBeforeDownloading() {
        val settings = AppSettings()
        assertFalse(settings.autoDownloadOnShare)
        assertEquals(QualityPreference.P720, settings.defaultQuality)
        assertEquals(XApiMode.AUTO, settings.xApiMode)
        assertEquals(BskyApiMode.DEFAULT, settings.bskyApiMode)
    }

    @Test
    fun qualityLabelsUseTheSmallerDimension() {
        assertEquals(
            "720p",
            qualityShortLabel(MediaVariant(url = "https://video.twimg.com/1280x720/clip.mp4", width = 1280, height = 720))
        )
        assertEquals(
            "720p",
            qualityShortLabel(MediaVariant(url = "https://video.twimg.com/720x1280/clip.mp4", width = 720, height = 1280))
        )
    }
}
