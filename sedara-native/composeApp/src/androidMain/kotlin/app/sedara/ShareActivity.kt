package app.sedara

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent

class ShareActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val sharedUrl = when (intent?.action) {
            Intent.ACTION_SEND -> extractPostUrl(intent?.getStringExtra(Intent.EXTRA_TEXT).orEmpty())
            Intent.ACTION_VIEW -> intent?.data?.toString()?.takeIf { parsePostInput(it) != null }
            else -> null
        }
        if (sharedUrl == null) {
            finish()
            return
        }

        val platform = AndroidPlatform(this)
        setContent {
            ShareIntentScreen(
                url = sharedUrl,
                platform = platform,
                settingsStorage = AndroidSettingsStorage(this),
                historyStorage = AndroidHistoryStorage(this),
                onDone = { finish() }
            )
        }
    }
}
