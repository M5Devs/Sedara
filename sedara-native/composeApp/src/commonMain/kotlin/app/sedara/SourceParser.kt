package app.sedara

private val X_HOSTS = setOf(
    "x.com", "www.x.com", "mobile.x.com", "m.x.com",
    "twitter.com", "www.twitter.com", "mobile.twitter.com", "m.twitter.com",
    "fxtwitter.com", "www.fxtwitter.com", "vxtwitter.com", "www.vxtwitter.com",
    "fixupx.com", "www.fixupx.com", "nitter.net", "www.nitter.net"
)

private val BSKY_HOSTS = setOf("bsky.app", "www.bsky.app")
private val BSKY_HANDLE = Regex("^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$")
private val BSKY_DID = Regex("^did:(?:plc|web):[A-Za-z0-9._:%-]+$")
private val BSKY_RKEY = Regex("^[A-Za-z0-9._~:-]{1,512}$")
private val HTTP_URL = Regex("^(?:https?://)?([^/?#]+)([^?#]*)", RegexOption.IGNORE_CASE)
private val STATUS_PATH = Regex("/status(?:es)?/(\\d{1,25})", RegexOption.IGNORE_CASE)
private val BSKY_POST_PATH = Regex("^/profile/([^/]+)/post/([^/]+)/?$", RegexOption.IGNORE_CASE)

sealed interface ParsedPost {
    data class X(val id: String) : ParsedPost
    data class Bsky(val uri: String, val actor: String, val rkey: String) : ParsedPost
}

private fun percentDecode(value: String): String {
    if ('%' !in value) return value
    val bytes = mutableListOf<Byte>()
    var index = 0
    while (index < value.length) {
        val char = value[index]
        if (char == '%' && index + 2 < value.length) {
            val hex = value.substring(index + 1, index + 3)
            val parsed = hex.toIntOrNull(16)
            if (parsed != null) {
                bytes += parsed.toByte()
                index += 3
                continue
            }
        }
        val encoded = char.toString().encodeToByteArray()
        bytes += encoded.toList()
        index += 1
    }
    return bytes.toByteArray().decodeToString()
}

private fun cleanBskyActor(raw: String): String? {
    val actor = percentDecode(raw).trim().removePrefix("@")
    if (actor.isEmpty()) return null
    if (BSKY_DID.matches(actor)) return actor
    if (BSKY_HANDLE.matches(actor) && actor.contains('.')) return actor
    return null
}

private fun splitUrl(input: String): Pair<String, String>? {
    val match = HTTP_URL.matchEntire(input.trim()) ?: return null
    val host = match.groupValues[1].substringBefore(':').lowercase()
    return host to match.groupValues[2]
}

fun parsePostInput(input: String): ParsedPost? {
    val trimmed = input.trim()
    if (trimmed.isEmpty()) return null
    if (Regex("^\\d{1,25}$").matches(trimmed)) return ParsedPost.X(trimmed)

    val atMatch = Regex("^at://([^/]+)/app\\.bsky\\.feed\\.post/([^/?#]+)$", RegexOption.IGNORE_CASE)
        .matchEntire(trimmed)
    if (atMatch != null) {
        val actor = cleanBskyActor(atMatch.groupValues[1]) ?: return null
        val rkey = percentDecode(atMatch.groupValues[2])
        if (!BSKY_RKEY.matches(rkey)) return null
        return ParsedPost.Bsky("at://$actor/app.bsky.feed.post/$rkey", actor, rkey)
    }

    val (host, path) = splitUrl(trimmed) ?: return null
    if (host in X_HOSTS) {
        val id = STATUS_PATH.find(path)?.groupValues?.getOrNull(1) ?: return null
        return ParsedPost.X(id)
    }
    if (host in BSKY_HOSTS) {
        val match = BSKY_POST_PATH.matchEntire(path) ?: return null
        val actor = cleanBskyActor(match.groupValues[1]) ?: return null
        val rkey = percentDecode(match.groupValues[2])
        if (!BSKY_RKEY.matches(rkey)) return null
        return ParsedPost.Bsky("at://$actor/app.bsky.feed.post/$rkey", actor, rkey)
    }
    return null
}

fun extractPostUrl(text: String): String? {
    return Regex("https?://[^\\s]+", RegexOption.IGNORE_CASE)
        .findAll(text)
        .map { it.value.trimEnd('.', ',', ')', ']', '}') }
        .firstOrNull { parsePostInput(it) != null }
}
