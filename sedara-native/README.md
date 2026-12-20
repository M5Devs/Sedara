# Sedara Native

Sedara Native is a Kotlin Multiplatform / Compose Multiplatform app for viewing and downloading media from X (Twitter) and Bluesky. It ships as an Android app and a Desktop JVM app from one shared Compose UI.

The web app in the repository root is intentionally untouched. This directory is a self-contained native project.

- **License:** AGPL-3.0 (see `LICENSE`)
- **Android:** `minSdk = 24`, `targetSdk = 35`
- **Desktop:** JVM (Compose Desktop)
- **Shared UI:** `composeApp/src/commonMain`
- **Networking:** Ktor Client + kotlinx.serialization

## Features

- Paste an X/Twitter or Bluesky post URL, or share a post to Sedara on Android.
- Download original photos, all available MP4 video qualities, and GIF loops.
- Browse local download history with filters and search.
- Open, share, re-download, and delete downloaded media.
- English and Arabic UI with RTL support.
- Light, dark, and system themes.
- Filename sanitization that keeps Arabic/Unicode text and removes filesystem-illegal characters.
- Safe destination handling: Android uses MediaStore (API 29+) or a scoped `Download/Sedara` / `Movies/Sedara` folder on older versions; Desktop uses a normal user-selected folder.
- Exact file sizes for video variants via a lightweight HEAD request before presenting quality choices.

## Share confirmation (default)

By default, Sedara asks before downloading. When Android shares a post to Sedara, a transparent `ShareActivity` opens a confirmation dialog over the source app with:

1. Author, platform, post text, and a thumbnail preview.
2. Every available video quality, labelled like `720p · 8.2 MB`.
3. A pre-selected quality based on the default quality setting (720p by default, never an accidental 4K download).
4. The destination folder, with a quick change action.
5. `Download` and `Cancel` actions.

Settings has an optional **Auto-download immediately** switch. When it is on, the confirmation dialog is skipped and the configured default quality/folder are used.

## API providers

Open **Settings → X / Twitter API provider** or **Bluesky API provider**.

### X / Twitter

| Mode | Behaviour |
| --- | --- |
| `Auto` | FxTwitter first, VxTwitter fallback. This is the default. |
| `FxTwitter only` | Uses `https://api.fxtwitter.com`. |
| `VxTwitter only` | Uses `https://api.vxtwitter.com`. |
| `Custom server` | Uses a user-supplied HTTPS base URL and compatibility format. |

Custom compatibility formats:

- **FxTwitter-compatible:** `GET {base}/status/{id}` returning the normal FxTwitter response.
- **VxTwitter-compatible:** `GET {base}/i/status/{id}` returning the normal VxTwitter response.
- **Sedara Unified API:** `GET {base}/post/{id}` returning either a `PostMedia` object or `{ "post": PostMedia }`.

A `{id}` placeholder in the custom base URL is also supported.

The settings screen validates that custom URLs use `https://`, offers **Test connection**, and **Reset to default**.

### Bluesky

- **Default:** `https://public.api.bsky.app` (free, unauthenticated XRPC).
- **Custom AppView / server URL:** an HTTPS base URL. The app appends `/xrpc` when needed and calls the standard `app.bsky.feed.getPostThread` and `app.bsky.actor.getProfile` endpoints.

Custom Bluesky URLs are validated as HTTPS and have the same test/reset actions.

All provider preferences are persisted locally with the rest of the app settings.

### Sedara Unified API contract

```json
{
  "platform": "X",
  "id": "1234567890",
  "url": "https://x.com/user/status/1234567890",
  "authorName": "Author",
  "authorHandle": "author",
  "text": "Post text",
  "createdAtEpochMs": 1732824684000,
  "items": [
    {
      "id": "1234567890-photo-1",
      "kind": "PHOTO",
      "url": "https://pbs.twimg.com/media/example.jpg?name=orig",
      "thumbnailUrl": "https://pbs.twimg.com/media/example.jpg?name=orig",
      "width": 1200,
      "height": 800,
      "mimeType": "image/jpeg",
      "variants": [
        {
          "url": "https://pbs.twimg.com/media/example.jpg?name=orig",
          "width": 1200,
          "height": 800,
          "mimeType": "image/jpeg"
        }
      ]
    }
  ]
}
```

`platform` is `X` or `BLUESKY`; `kind` is `PHOTO`, `VIDEO`, or `GIF`. Video variants use `mimeType: "video/mp4"` and may include `bitrate`, `sizeBytes`, `width`, and `height`.

## Build

Requirements: JDK 17+ (JDK 21 is used in CI), Android SDK platform 35, and build-tools 35.0.0 for Android builds.

```bash
cd sedara-native

# Desktop build and tests
./gradlew :composeApp:desktopTest
./gradlew :composeApp:run

# Android debug APK
export ANDROID_HOME=/path/to/android-sdk
./gradlew :composeApp:assembleDebug
# APK: composeApp/build/outputs/apk/debug/composeApp-debug.apk

# Desktop packages
./gradlew :composeApp:packageDistributionForCurrentOS
```

`ANDROID_HOME` can also be written to a local `local.properties` file. That file is ignored by git.

## Project layout

```
sedara-native/
├── build.gradle.kts
├── settings.gradle.kts
├── gradle/wrapper/
├── composeApp/
│   ├── build.gradle.kts
│   └── src/
│       ├── commonMain/kotlin/app/sedara/   # UI, models, Ktor API, settings, history
│       ├── androidMain/                    # Activity, share intent, MediaStore, FileProvider
│       ├── desktopMain/                    # Desktop window, folder chooser, file downloads
│       └── commonTest/                     # filename/parser unit tests
└── README.md
```

## Security notes

- Custom provider URLs must use HTTPS.
- The native app talks directly to public metadata APIs; it does not bundle an open download proxy.
- Android 13+ notification permission is requested only for download progress notifications.
- Downloaded files stay on the user's device. History metadata is stored locally and can be cleared at any time.

## License

Sedara is free software licensed under the **GNU Affero General Public License v3.0**. See `LICENSE`.
