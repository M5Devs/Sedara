package app.sedara

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class FilenameTest {
    @Test
    fun keepsArabicAndRemovesIllegalCharacters() {
        assertEquals(
            "خالد - مرحبا بالعالم.jpg",
            buildMediaFilename("خالد", "مرحبا بالعالم", "123", "jpg")
        )
        assertEquals(
            "A B - C D.jpg",
            buildMediaFilename("A/B", "C:D*?", "123", "jpg")
        )
    }

    @Test
    fun numbersMultipleItems() {
        assertEquals(
            "SpaceX - Launch 2.mp4",
            buildMediaFilename("SpaceX", "Launch", "123", "mp4", index = 2, multiple = true)
        )
    }

    @Test
    fun fallsBackToIdWhenTextIsEmpty() {
        assertEquals(
            "SpaceX - 123.mp4",
            buildMediaFilename("SpaceX", "   ", "123", "mp4")
        )
        assertEquals("123.mp4", buildMediaFilename("SpaceX", "Launch", "123", "mp4", format = FilenameFormat.TWEET_ID))
    }

    @Test
    fun parsesXAndBlueskyInputs() {
        assertTrue(parsePostInput("https://x.com/SpaceX/status/1732824684683784516") is ParsedPost.X)
        assertTrue(parsePostInput("1732824684683784516") is ParsedPost.X)
        assertTrue(
            parsePostInput("https://bsky.app/profile/bsky.app/post/3n2m24be4e223") is ParsedPost.Bsky
        )
        assertTrue(
            parsePostInput("at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.post/3n2m24be4e223") is ParsedPost.Bsky
        )
    }
}
