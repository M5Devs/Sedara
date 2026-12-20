package app.sedara

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BrokenImage
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateMap
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private object ImageMemoryCache {
    val images: SnapshotStateMap<String, ImageBitmap> = mutableStateMapOf()
}

@Composable
fun RemoteImage(
    url: String?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop
) {
    val api = LocalApi.current
    var bitmap by remember(url) { mutableStateOf(url?.let { ImageMemoryCache.images[it] }) }
    var failed by remember(url) { mutableStateOf(false) }

    LaunchedEffect(url) {
        if (url.isNullOrBlank() || bitmap != null) return@LaunchedEffect
        val cached = ImageMemoryCache.images[url]
        if (cached != null) {
            bitmap = cached
            return@LaunchedEffect
        }
        val bytes = runCatching { api.fetchImageBytes(url) }.getOrNull()
        if (bytes == null) {
            failed = true
            return@LaunchedEffect
        }
        val decoded = withContext(Dispatchers.Default) { decodeImageBytes(bytes) }
        if (decoded != null) {
            ImageMemoryCache.images[url] = decoded
            bitmap = decoded
        } else {
            failed = true
        }
    }

    Box(modifier = modifier.background(MaterialTheme.colorScheme.surfaceVariant)) {
        val image = bitmap
        if (image != null) {
            Image(
                bitmap = image,
                contentDescription = contentDescription,
                modifier = Modifier.fillMaxSize(),
                contentScale = contentScale
            )
        } else {
            Icon(
                imageVector = Icons.Outlined.BrokenImage,
                contentDescription = if (failed) contentDescription else null,
                modifier = Modifier.fillMaxSize(0.32f),
                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f)
            )
        }
    }
}
