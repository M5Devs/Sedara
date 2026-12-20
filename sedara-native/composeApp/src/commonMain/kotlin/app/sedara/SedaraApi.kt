package app.sedara

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.accept
import io.ktor.client.request.get
import io.ktor.client.request.head
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.encodeURLParameter
import io.ktor.http.isSuccess
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.datetime.Instant
import kotlinx.serialization.Serializable
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull

class ApiException(message: String) : Exception(message)

@Serializable
private data class FxResponse(
    val tweet: FxTweet? = null,
    val message: String? = null
)

@Serializable
private data class FxTweet(
    val id: String? = null,
    val url: String? = null,
    val text: String? = null,
    val created_at: String? = null,
    val created_timestamp: Long? = null,
    val author: FxAuthor? = null,
    val media: FxMedia? = null
)

@Serializable
private data class FxAuthor(
    val id: String? = null,
    val name: String? = null,
    val screen_name: String? = null,
    val avatar_url: String? = null
)

@Serializable
private data class FxMedia(
    val photos: List<FxPhoto>? = null,
    val videos: List<FxVideo>? = null
)

@Serializable
private data class FxPhoto(
    val url: String? = null,
    val width: Int? = null,
    val height: Int? = null,
    val altText: String? = null
)

@Serializable
private data class FxVideo(
    val url: String? = null,
    val thumbnail_url: String? = null,
    val duration: Double? = null,
    val width: Int? = null,
    val height: Int? = null,
    val type: String? = null,
    val variants: List<FxVariant>? = null
)

@Serializable
private data class FxVariant(
    val url: String? = null,
    val bitrate: Long? = null,
    val content_type: String? = null,
    val width: Int? = null,
    val height: Int? = null
)

@Serializable
private data class VxTweet(
    val tweetID: String? = null,
    val tweetURL: String? = null,
    val text: String? = null,
    val user_name: String? = null,
    val user_screen_name: String? = null,
    val user_profile_image_url: String? = null,
    val date: String? = null,
    val media_extended: List<VxMedia>? = null
)

@Serializable
private data class VxMedia(
    val type: String? = null,
    val url: String? = null,
    val thumbnail_url: String? = null,
    val duration_millis: Long? = null,
    val size: VxSize? = null
)

@Serializable
private data class VxSize(val width: Int? = null, val height: Int? = null)

class SedaraApi(private val client: HttpClient = createPlatformHttpClient()) {
    private val pdsCache = mutableMapOf<String, String>()

    suspend fun loadPost(input: String, settings: AppSettings): PostMedia {
        return when (val parsed = parsePostInput(input)) {
            is ParsedPost.X -> loadXPost(parsed.id, settings)
            is ParsedPost.Bsky -> loadBskyPost(parsed, settings)
            null -> throw ApiException("Paste an X/Twitter or Bluesky post URL.")
        }
    }

    suspend fun fetchImageBytes(url: String): ByteArray {
        val response = client.get(url) {
            accept(ContentType.Any)
        }
        if (!response.status.isSuccess()) {
            throw ApiException("Image request failed (HTTP ${response.status.value}).")
        }
        return response.body()
    }

    private suspend fun loadXPost(id: String, settings: AppSettings): PostMedia {
        return when (settings.xApiMode) {
            XApiMode.FXTWITTER -> loadFxPost(id, FX_BASE)
            XApiMode.VXTWITTER -> loadVxPost(id, VX_BASE)
            XApiMode.CUSTOM -> loadCustomXPost(id, settings)
            XApiMode.AUTO -> {
                val fxResult = runCatching { loadFxPost(id, FX_BASE) }
                fxResult.getOrNull()?.let { return it }
                val vxResult = runCatching { loadVxPost(id, VX_BASE) }
                vxResult.getOrNull()?.let { return it }
                throw ApiException(
                    "Could not load this X post from FxTwitter or VxTwitter. " +
                        "It may be deleted, protected, or age-restricted."
                )
            }
        }
    }

    private suspend fun loadCustomXPost(id: String, settings: AppSettings): PostMedia {
        val base = settings.customXApiUrl.trim().trimEnd('/')
        requireHttps(base, "Custom X API")
        return when (settings.customXApiFormat) {
            XApiFormat.FXTWITTER -> loadFxPost(id, base)
            XApiFormat.VXTWITTER -> loadVxPost(id, base)
            XApiFormat.SEDARA_UNIFIED -> loadUnifiedXPost(id, base)
        }
    }

    private suspend fun loadUnifiedXPost(id: String, base: String): PostMedia {
        val url = when {
            base.contains("{id}") -> base.replace("{id}", id)
            base.endsWith("/status") -> "$base/$id"
            else -> "$base/post/$id"
        }
        val text = fetchText(url)
        val root = SedaraJson.parseToJsonElement(text).jsonObject
        val postObject = root["post"]?.jsonObject ?: root
        val post = runCatching { SedaraJson.decodeFromJsonElement<PostMedia>(postObject) }
            .getOrElse { throw ApiException("The Sedara Unified API returned an invalid post payload.") }
        if (post.items.isEmpty()) throw ApiException("This X post has no downloadable media.")
        return post.copy(items = withHeadSizes(post.items))
    }

    private fun requireHttps(url: String, label: String) {
        if (!url.startsWith("https://", ignoreCase = true) || url.length <= 8) {
            throw ApiException("$label URL must be a valid HTTPS address.")
        }
    }

    private suspend fun loadFxPost(id: String, apiBase: String): PostMedia {
        val base = apiBase.trim().ifEmpty { "https://api.fxtwitter.com" }
        val url = if (base.contains("{id}")) {
            base.replace("{id}", id)
        } else if (base.trimEnd('/').endsWith("/status")) {
            "${base.trimEnd('/')}/$id"
        } else {
            "${base.trimEnd('/')}/status/$id"
        }
        val payload = fetchJson<FxResponse>(url)
        val tweet = payload.tweet ?: throw ApiException(payload.message ?: "FxTwitter returned no tweet.")
        val author = tweet.author
        val photos = tweet.media?.photos.orEmpty().mapNotNull { photo ->
            val rawUrl = photo.url ?: return@mapNotNull null
            val url = forceXOriginal(rawUrl)
            MediaItem(
                id = "${tweet.id ?: id}-photo-${photo.url.hashCode()}",
                kind = MediaKind.PHOTO,
                url = url,
                thumbnailUrl = url,
                width = photo.width,
                height = photo.height,
                mimeType = "image/jpeg",
                variants = listOf(
                    MediaVariant(
                        url = url,
                        width = photo.width,
                        height = photo.height,
                        mimeType = "image/jpeg"
                    )
                )
            )
        }
        val videos = tweet.media?.videos.orEmpty().mapNotNull { video ->
            val variants = video.variants.orEmpty()
                .mapNotNull { variant ->
                    val variantUrl = variant.url ?: return@mapNotNull null
                    val mime = variant.content_type ?: "video/mp4"
                    if (!mime.contains("mp4", ignoreCase = true)) return@mapNotNull null
                    val width = variant.width ?: resolutionFromUrl(variantUrl)?.first
                    val height = variant.height ?: resolutionFromUrl(variantUrl)?.second
                    MediaVariant(
                        url = variantUrl,
                        width = width,
                        height = height,
                        bitrate = variant.bitrate,
                        mimeType = "video/mp4"
                    )
                }
                .ifEmpty {
                    val fallback = video.url ?: return@ifEmpty emptyList()
                    listOf(
                        MediaVariant(
                            url = fallback,
                            width = video.width,
                            height = video.height,
                            mimeType = "video/mp4"
                        )
                    )
                }
                .sortedWith(variantComparator())
            if (variants.isEmpty()) return@mapNotNull null
            val isGif = video.type.equals("gif", ignoreCase = true)
            MediaItem(
                id = "${tweet.id ?: id}-video-${video.url.hashCode()}",
                kind = if (isGif) MediaKind.GIF else MediaKind.VIDEO,
                url = variants.first().url,
                thumbnailUrl = video.thumbnail_url,
                width = video.width ?: variants.first().width,
                height = video.height ?: variants.first().height,
                durationSeconds = video.duration,
                mimeType = "video/mp4",
                variants = variants
            )
        }
        val items = photos + videos
        if (items.isEmpty()) throw ApiException("This X post has no downloadable photos, videos, or GIFs.")
        return PostMedia(
            platform = PlatformType.X,
            id = tweet.id ?: id,
            url = tweet.url ?: "https://x.com/i/status/$id",
            authorName = author?.name?.ifBlank { null } ?: author?.screen_name ?: "Unknown",
            authorHandle = author?.screen_name ?: "",
            text = tweet.text.orEmpty(),
            createdAtEpochMs = tweet.created_timestamp?.times(1000)
                ?: parseInstantMillis(tweet.created_at),
            items = withHeadSizes(items)
        )
    }

    private suspend fun loadVxPost(id: String, apiBase: String = VX_BASE): PostMedia {
        val endpoint = when {
            apiBase.contains("{id}") -> apiBase.replace("{id}", id)
            apiBase.trimEnd('/').endsWith("/i/status") -> "${apiBase.trimEnd('/')}/$id"
            else -> "${apiBase.trimEnd('/')}/i/status/$id"
        }
        val tweet = fetchJson<VxTweet>(endpoint)
        val media = tweet.media_extended.orEmpty().mapNotNull { item ->
            val rawUrl = item.url ?: return@mapNotNull null
            val isGif = item.type.equals("gif", ignoreCase = true)
            val isVideo = item.type.equals("video", ignoreCase = true) || isGif
            if (isVideo) {
                val variant = MediaVariant(
                    url = rawUrl,
                    width = item.size?.width,
                    height = item.size?.height,
                    mimeType = "video/mp4"
                )
                MediaItem(
                    id = "${tweet.tweetID ?: id}-video-${rawUrl.hashCode()}",
                    kind = if (isGif) MediaKind.GIF else MediaKind.VIDEO,
                    url = rawUrl,
                    thumbnailUrl = item.thumbnail_url,
                    width = item.size?.width,
                    height = item.size?.height,
                    durationSeconds = item.duration_millis?.div(1000.0),
                    mimeType = "video/mp4",
                    variants = listOf(variant)
                )
            } else {
                val url = forceXOriginal(rawUrl)
                MediaItem(
                    id = "${tweet.tweetID ?: id}-photo-${rawUrl.hashCode()}",
                    kind = MediaKind.PHOTO,
                    url = url,
                    thumbnailUrl = url,
                    width = item.size?.width,
                    height = item.size?.height,
                    mimeType = "image/jpeg",
                    variants = listOf(
                        MediaVariant(
                            url = url,
                            width = item.size?.width,
                            height = item.size?.height,
                            mimeType = "image/jpeg"
                        )
                    )
                )
            }
        }
        if (media.isEmpty()) throw ApiException("This X post has no downloadable media.")
        return PostMedia(
            platform = PlatformType.X,
            id = tweet.tweetID ?: id,
            url = tweet.tweetURL ?: "https://x.com/i/status/$id",
            authorName = tweet.user_name?.ifBlank { null } ?: tweet.user_screen_name ?: "Unknown",
            authorHandle = tweet.user_screen_name ?: "",
            text = tweet.text.orEmpty(),
            createdAtEpochMs = parseInstantMillis(tweet.date),
            items = withHeadSizes(media)
        )
    }

    private suspend fun loadBskyPost(parsed: ParsedPost.Bsky, settings: AppSettings): PostMedia {
        val endpoint = "${bskyBase(settings)}/app.bsky.feed.getPostThread" +
            "?uri=${parsed.uri.encodeURLParameter()}&depth=0&parentHeight=1"
        val root = fetchJsonObject(endpoint)
        val thread = root["thread"]?.jsonObject ?: throw ApiException("Bluesky returned no thread.")
        val post = thread["post"]?.jsonObject ?: throw ApiException("That Bluesky post could not be found.")
        val author = post["author"]?.jsonObject
        val record = post["record"]?.jsonObject
        val embed = post["embed"]?.jsonObject
        val handle = author?.string("handle") ?: parsed.actor
        val did = author?.string("did") ?: parsed.actor
        val items = parseBskyEmbed(embed, record, did, parsed.rkey)
        if (items.isEmpty()) throw ApiException("This Bluesky post has no downloadable photos or videos.")
        return PostMedia(
            platform = PlatformType.BLUESKY,
            id = parsed.rkey,
            url = "https://bsky.app/profile/$handle/post/${parsed.rkey}",
            authorName = author?.string("displayName")?.ifBlank { null } ?: handle,
            authorHandle = handle,
            text = record?.string("text").orEmpty(),
            createdAtEpochMs = parseInstantMillis(record?.string("createdAt")),
            items = withHeadSizes(items)
        )
    }

    private suspend fun parseBskyEmbed(
        embed: JsonObject?,
        record: JsonObject?,
        did: String,
        rkey: String
    ): List<MediaItem> {
        if (embed == null) return emptyList()
        return when (embed.string("\$type")) {
            "app.bsky.embed.images#view" -> {
                val images = embed["images"]?.jsonArray.orEmpty()
                images.mapIndexedNotNull { index, element ->
                    val image = element.jsonObject
                    val full = image.string("fullsize") ?: image.string("thumb") ?: return@mapIndexedNotNull null
                    val thumb = image.string("thumb") ?: full
                    val aspect = image["aspectRatio"]?.jsonObject
                    val width = aspect?.int("width")
                    val height = aspect?.int("height")
                    MediaItem(
                        id = "$rkey-photo-$index",
                        kind = MediaKind.PHOTO,
                        url = full,
                        thumbnailUrl = thumb,
                        width = width,
                        height = height,
                        mimeType = "image/webp",
                        variants = listOf(
                            MediaVariant(url = full, width = width, height = height, mimeType = "image/webp")
                        )
                    )
                }
            }

            "app.bsky.embed.video#view" -> {
                listOfNotNull(bskyVideo(embed, record, did, rkey))
            }

            "app.bsky.embed.recordWithMedia#view" -> {
                parseBskyEmbed(embed["media"]?.jsonObject, record, did, rkey)
            }

            else -> emptyList()
        }
    }

    private suspend fun bskyVideo(
        view: JsonObject,
        record: JsonObject?,
        did: String,
        rkey: String
    ): MediaItem? {
        val cid = view.string("cid") ?: return null
        val aspect = view["aspectRatio"]?.jsonObject
        val width = aspect?.int("width")
        val height = aspect?.int("height")
        val rawEmbed = record?.get("embed")?.jsonObject
        val rawVideo = when (rawEmbed?.string("\$type")) {
            "app.bsky.embed.video" -> rawEmbed["video"]?.jsonObject
            "app.bsky.embed.recordWithMedia" ->
                rawEmbed["media"]?.jsonObject?.get("video")?.jsonObject
            else -> null
        }
        val size = rawVideo?.long("size")
        val mime = rawVideo?.string("mimeType") ?: "video/mp4"
        val pds = resolvePds(did)
        val url = "$pds/xrpc/com.atproto.sync.getBlob" +
            "?did=${did.encodeURLParameter()}&cid=${cid.encodeURLParameter()}"
        val variant = MediaVariant(
            url = url,
            width = width,
            height = height,
            bitrate = 0L,
            sizeBytes = size,
            mimeType = mime
        )
        return MediaItem(
            id = "$rkey-video-$cid",
            kind = MediaKind.VIDEO,
            url = url,
            thumbnailUrl = view.string("thumbnail"),
            width = width,
            height = height,
            mimeType = mime,
            variants = listOf(variant)
        )
    }

    private fun bskyBase(settings: AppSettings): String {
        val configured = if (settings.bskyApiMode == BskyApiMode.CUSTOM) {
            settings.customBskyApiUrl.trim().trimEnd('/')
        } else {
            BSKY_BASE
        }
        if (settings.bskyApiMode == BskyApiMode.CUSTOM) requireHttps(configured, "Custom Bluesky API")
        val base = configured.ifEmpty { BSKY_BASE }
        return if (base.endsWith("/xrpc")) base else "$base/xrpc"
    }

    suspend fun testXConnection(settings: AppSettings): String {
        val sampleId = "1732824684683784516"
        if (settings.xApiMode == XApiMode.CUSTOM) {
            val base = settings.customXApiUrl.trim().trimEnd('/')
            requireHttps(base, "Custom X API")
            return runCatching {
                loadCustomXPost(sampleId, settings)
                "Connection OK"
            }.getOrElse {
                val reachable = runCatching { client.get(base) { accept(ContentType.Any) } }
                    .getOrNull()
                    ?.status
                    ?.isSuccess() == true
                if (reachable) "Server reachable" else throw it
            }
        }
        val testSettings = when (settings.xApiMode) {
            XApiMode.FXTWITTER -> settings.copy(xApiMode = XApiMode.FXTWITTER)
            XApiMode.VXTWITTER -> settings.copy(xApiMode = XApiMode.VXTWITTER)
            else -> settings.copy(xApiMode = XApiMode.AUTO)
        }
        loadXPost(sampleId, testSettings)
        return "Connection OK"
    }

    suspend fun testBskyConnection(settings: AppSettings): String {
        val base = bskyBase(settings)
        val profile = fetchJsonObject(
            "$base/app.bsky.actor.getProfile?actor=${"bsky.app".encodeURLParameter()}"
        )
        if (profile["did"] == null) throw ApiException("Bluesky returned an invalid profile.")
        return "Connection OK"
    }

    private suspend fun fetchText(url: String): String {
        val response = client.get(url) {
            accept(ContentType.Any)
        }
        if (!response.status.isSuccess()) {
            throw ApiException("API request failed (HTTP ${response.status.value}).")
        }
        return response.bodyAsText()
    }

    private suspend fun resolvePds(did: String): String {
        pdsCache[did]?.let { return it }
        val document = runCatching { fetchJsonObject("https://plc.directory/$did") }.getOrNull()
        val services = document?.get("service")?.jsonArray
        val endpoint = services?.firstNotNullOfOrNull { service ->
            val obj = service.jsonObject
            val id = obj.string("id").orEmpty()
            if (id == "#atproto_pds" || id.endsWith("#atproto_pds")) {
                obj.string("serviceEndpoint")
            } else {
                null
            }
        }?.trimEnd('/')
        val resolved = if (endpoint?.startsWith("https://") == true) endpoint else "https://bsky.social"
        pdsCache[did] = resolved
        return resolved
    }

    private suspend fun withHeadSizes(items: List<MediaItem>): List<MediaItem> {
        return coroutineScope {
            items.map { item ->
                if (item.kind == MediaKind.PHOTO) {
                    item
                } else {
                    val sized = item.variants.map { variant ->
                        if (variant.sizeBytes != null) {
                            variant
                        } else {
                            variant.copy(sizeBytes = headContentLength(variant.url))
                        }
                    }
                    item.copy(variants = sized)
                }
            }
        }
    }

    private suspend fun headContentLength(url: String): Long? {
        return runCatching {
            val response = client.head(url) {
                accept(ContentType.Any)
            }
            if (!response.status.isSuccess()) return@runCatching null
            response.headers["content-length"]?.toLongOrNull()
        }.getOrNull()
    }

    private suspend inline fun <reified T> fetchJson(url: String): T {
        val response = client.get(url) {
            accept(ContentType.Application.Json)
        }
        if (!response.status.isSuccess()) {
            throw ApiException("API request failed (HTTP ${response.status.value}).")
        }
        return SedaraJson.decodeFromString<T>(response.bodyAsText())
    }

    private suspend fun fetchJsonObject(url: String): JsonObject {
        val response = client.get(url) {
            accept(ContentType.Application.Json)
        }
        if (!response.status.isSuccess()) {
            throw ApiException("API request failed (HTTP ${response.status.value}).")
        }
        return SedaraJson.parseToJsonElement(response.bodyAsText()).jsonObject
    }

    private fun forceXOriginal(raw: String): String {
        val base = raw.substringBefore('?').substringBefore('#')
        return "$base?name=orig"
    }

    private fun resolutionFromUrl(url: String): Pair<Int, Int>? {
        val match = Regex("/(\\d{2,4})x(\\d{2,4})/").find(url) ?: return null
        val width = match.groupValues[1].toIntOrNull() ?: return null
        val height = match.groupValues[2].toIntOrNull() ?: return null
        return width to height
    }

    private fun variantComparator(): Comparator<MediaVariant> =
        compareByDescending<MediaVariant> { it.bitrate ?: 0L }
            .thenByDescending { (it.width ?: 0) * (it.height ?: 0) }

    private fun parseInstantMillis(value: String?): Long? {
        if (value.isNullOrBlank()) return null
        return runCatching { Instant.parse(value).toEpochMilliseconds() }.getOrNull()
    }

    companion object {
        private const val FX_BASE = "https://api.fxtwitter.com"
        private const val VX_BASE = "https://api.vxtwitter.com"
        private const val BSKY_BASE = "https://public.api.bsky.app"
    }
}

private fun JsonObject.string(key: String): String? =
    this[key]?.let { element -> (element as? JsonPrimitive)?.contentOrNull }

private fun JsonObject.int(key: String): Int? =
    this[key]?.jsonPrimitive?.contentOrNull?.toIntOrNull()

private fun JsonObject.long(key: String): Long? =
    this[key]?.jsonPrimitive?.longOrNull

private fun JsonArray?.orEmpty(): List<JsonElement> = this ?: emptyList()
