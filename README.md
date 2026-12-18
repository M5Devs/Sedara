# Sedara

**Download and remix media from X and Bluesky.** Sedara is an open-source SvelteKit app that
reads public post and profile metadata from [FxTwitter](https://github.com/FxEmbed/FxEmbed), with
[VxTwitter](https://github.com/dylanpdx/BetterTwitFix) as an automatic X fallback, and from the
free unauthenticated [Bluesky public API](https://docs.bsky.app/), then streams original files
through a narrow, host-allowlisted proxy. No X API keys. No Bluesky login. No server bill by
default. No file ever stored.

**Repository:** [github.com/M5Devs/Sedara](https://github.com/M5Devs/Sedara)

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-8b5cf6.svg)](https://github.com/M5Devs/Sedara/blob/main/LICENSE)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-ff3e00.svg)](https://svelte.dev/docs/kit)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06b6d4.svg)](https://tailwindcss.com)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020.svg)](https://developers.cloudflare.com/workers/)

---

## Tools

| Tool | What it does | Runs |
| --- | --- | --- |
| **Photo Downloader** | Every attached photo from X or Bluesky. X URLs use `?name=orig`; Bluesky uses `feed_fullsize`, with alt-text display/copy and optional ZIP download | Server proxy + browser |
| **Batch Downloader** | Up to 10 mixed X and Bluesky post URLs queued at once, individual media downloads, and one client-side ZIP | Server proxy + browser |
| **Video Downloader** | All `video/mp4` variants from X (FxTwitter/VxTwitter) or Bluesky, sorted by bitrate with parsed resolutions and file sizes (HEAD, with estimate fallback), plus in-browser WAV audio extraction | Server proxy + browser |
| **GIF Downloader** | X GIF MP4 loops and Bluesky videos, with instant MP4 download or in-browser `.gif` conversion | Server + browser |
| **Bluesky Media Grid** | Every photo and video on a Bluesky profile in a paginated square grid, with individual downloads and a client-side photo ZIP | Server + browser |
| **Avatar & Banner** | Full-size X and Bluesky avatars and banners. X `_normal` / `_200x200` suffixes are stripped; Bluesky uses CDN originals | Server |
| **Thread Unroller** | Walks `replying_to_status` backwards from the last tweet (20 max), then exports Markdown, text, or print-to-PDF | Server + browser |
| **Link Cleaner** | Strips every query string and fragment, with copy buttons for `x.com`, `fxtwitter.com`, `fixupx.com`, and `vxtwitter.com` | Browser only |
| **Metadata Stripper** | Redraws JPEG/PNG/WebP files through a canvas to remove EXIF, GPS, camera, and XMP metadata | Browser only |
| **Tweet to Image** | PNG export with light / dim / dark themes, gradients, image-fit controls, expanded `t.co` URLs, X-style link preview cards, reply context with optional parent post, nested quotes, a Bluesky butterfly logo for Bluesky posts, and cached custom affiliate badges | Browser only |
| **Affiliate Directory** | Browse/search curated X affiliate badges and submit entries through a pre-filled GitHub issue | Browser + JSON API |
| **Character Counter** | X/Bluesky weighting rules: URLs = 23 chars, CJK/emoji = 2, 280, 300 or 25,000 limits | Browser only |
| **ID Finder** | X numeric tweet/user IDs and decoded snowflakes, plus Bluesky DIDs, handles, record keys and AT URIs | Server |
| **Font Generator** | 50 deduplicated Unicode alphabets across classic, boxed, effects and decorative categories, with filters and load-more | Browser only |
| **Save to Drive** | Optional Google Drive upload with the `drive.file` scope | Browser + Google |

## Architecture

```
Browser ──► SvelteKit routes (Cloudflare Workers or Node)
              │
              ├─ /api/tweet, /api/profile, /api/thread ──► api.fxtwitter.com   (X metadata)
              │                                      └──► api.vxtwitter.com   (X fallback)
              ├─ /api/tweet, /api/profile, /api/bsky-media ──► public.api.bsky.app (Bluesky metadata)
              │                                      └──► plc.directory / bsky.social (PDS lookup)
              └─ /api/download, /api/media ──► pbs.twimg.com
                                              video.twimg.com
                                              cdn.bsky.app
                                              video.bsky.app / video.cdn.bsky.app
                                              *.host.bsky.network (PDS blobs)

Browser ──► html-to-image / gifenc / fflate / Web Audio / Unicode maps   (no server round-trip)
```

- **Zero server cost:** the default adapter is `@sveltejs/adapter-cloudflare`. Every server
  endpoint uses only `fetch`, `Request`, `Response` and `ReadableStream`, so `adapter-node`
  produces an equivalent self-hostable server with no code changes.
- **Streaming only:** the proxy hands `upstream.body` straight to the client. Videos are never
  buffered in memory; range requests are forwarded so previews can seek.
- **Lightweight:** no `googleapis`, no `yt-dlp`, no server-side `ffmpeg`, no WASM. The only
  runtime dependencies are `html-to-image`, `gifenc`, and `fflate`.
- **Bluesky without keys:** post and profile metadata comes from `public.api.bsky.app`. Video
  blobs resolve through the author's PDS (`plc.directory` for `did:plc`, with a
  `bsky.social` `describeRepo` fallback) and stream through the same proxy.

## Quick start

```bash
git clone https://github.com/M5Devs/Sedara.git
cd sedara
npm install
npm run dev
```

Open http://localhost:5173.

To expose the dev server through a tunnel, allow the tunnel hostname (comma-separated,
a leading dot matches subdomains):

```bash
SEDARA_ALLOWED_HOSTS=.example.dev npm run dev -- --host 0.0.0.0 --port 12000
```

## Self-hosting

The default build targets **Cloudflare Workers**. The same SvelteKit app also builds to a
standalone **Node.js** server with `adapter-node`; no route or API code changes are required.

### Cloudflare Workers (recommended)

```bash
npm ci
npm run build
npx wrangler login          # or set CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
npm run deploy
```

`npm run deploy` runs `wrangler deploy` against the generated Worker config at
`.svelte-kit/cloudflare/worker/wrangler.json`. The root `wrangler.jsonc` sets the Worker name,
compatibility date, and observability. To enable **Save to Drive**, add
`PUBLIC_GOOGLE_CLIENT_ID` to the `vars` block in `wrangler.jsonc` (or set it in the Cloudflare
dashboard) and redeploy. For automatic deployments, connect the repository in **Workers Builds**
with `npm run build` as the build command and `npm run deploy` as the deploy command.

### Cloudflare Pages (legacy)

Cloudflare now recommends **Workers Static Assets** for new projects, and
`@sveltejs/adapter-cloudflare` v9 only emits that target. Sedara therefore uses Workers, not the
legacy Pages output. If you are migrating an existing Pages project:

1. Remove `pages_build_output_dir` from `wrangler.jsonc`.
2. Remove any `_routes.json` file and the adapter's `routes` option.
3. Replace `wrangler pages dev` / `wrangler pages deploy` with `wrangler dev` / `npm run deploy`.
4. Move automatic deployments from the Pages Git integration to **Workers Builds**.

Set `PUBLIC_GOOGLE_CLIENT_ID` as a Worker variable after migrating. For a new self-hosted
deployment, use the Workers instructions above or the Node.js instructions below.

### Node.js

```bash
npm ci
npm run build:node
ORIGIN=https://sedara.example.com PORT=3000 PUBLIC_GOOGLE_CLIENT_ID=... npm start
```

`adapter-node` writes `build/index.js`; `npm start` runs it. Set `ORIGIN` to the public origin so
SvelteKit can validate form posts and build absolute URLs. Put the server behind a TLS-terminating
reverse proxy and keep it alive with systemd, Docker, PM2, or your platform's process manager.
On Windows PowerShell, set the adapter with `$env:ADAPTER='node'; npm run build` instead of the
POSIX-style `build:node` script.

## Configuration

SvelteKit 3 declares environment variables in `src/env.ts` and exposes them through
`$app/env/public`. The variable is optional.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PUBLIC_GOOGLE_CLIENT_ID` | empty | Enables **Save to Drive**. Empty hides the integration. |

For local development, copy `.env.example` to `.env` and fill in what you need. On Cloudflare,
set them as Worker variables (`wrangler.jsonc` → `vars`, or the dashboard). On Node, export them
before `npm start`.

### Enabling Save to Drive

1. Create a **Web application** OAuth client in the Google Cloud console.
2. Enable the **Google Drive API** for that project.
3. Add your origin (e.g. `http://localhost:5173`) as an authorized JavaScript origin.
4. Set `PUBLIC_GOOGLE_CLIENT_ID` and rebuild.

Sedara requests only `https://www.googleapis.com/auth/drive.file`: it can create files and manage
the ones it created, and cannot read the rest of your Drive. Tokens live in memory for the length
of one upload.

## API

| Endpoint | Query | Returns |
| --- | --- | --- |
| `GET /api/tweet` | `url` or `id`, optional `sizes=1` | Normalized post from X or Bluesky: author, text, stats, photos, video variants, GIFs, quotes |
| `GET /api/profile` | `handle`, `url`, `id:123`, an X tweet URL, or a Bluesky profile/post URL | Normalized profile: avatar, banner, counts, metadata |
| `GET /api/bsky-media` | `actor` (Bluesky handle, DID, or profile URL), optional `cursor` | Bluesky profile plus normalized posts and the next pagination cursor |
| `GET /api/thread` | `url` or `id` of the last X tweet | Normalized X tweets in chronological order, plus `truncated` and `incomplete` flags |
| `GET /api/download` | `url` | Streams media with `Content-Disposition: attachment` |
| `GET /api/media` | `url` | Same stream with `Content-Disposition: inline` (previews, canvas, GIF conversion) |

X lookups use FxTwitter first. If it returns 404 or fails, Sedara retries the same tweet through
VxTwitter and normalizes the response into the same model. Bluesky URLs are detected first and
normalized from the public API; X behavior is unchanged.

Add `sizes=1` to `/api/tweet` to include exact MP4 file sizes. Sedara issues parallel `HEAD`
requests to allowlisted video hosts with a 2.5-second timeout; if a request fails or omits
`Content-Length`, the size falls back to `bitrate × duration / 8` and is marked estimated
(`sizeEstimated: true`). Bluesky blob sizes come from the post record and are preserved.

```bash
curl "http://localhost:5173/api/tweet?url=https://x.com/jack/status/20&sizes=1"
curl "http://localhost:5173/api/profile?handle=id:783214"
curl "http://localhost:5173/api/thread?url=https://x.com/statusisdown/status/2128389744270729709"
curl "http://localhost:5173/api/tweet?url=https://bsky.app/profile/bsky.app/post/3n4pwhcnzok2b&sizes=1"
curl "http://localhost:5173/api/bsky-media?actor=bsky.app"
curl -OJ "http://localhost:5173/api/download?url=https://pbs.twimg.com/media/....jpg?name=orig"
```

## Security model

- **Host allowlist:** `/api/download` and `/api/media` accept only HTTPS URLs on
  `pbs.twimg.com`, `video.twimg.com`, `cdn.bsky.app`, `video.bsky.app`,
  `video.cdn.bsky.app`, `bsky.social`, and `*.host.bsky.network`. Credentials in URLs,
  non-standard ports, non-HTTPS schemes, trailing dots and lookalike hostnames are rejected.
- **Validated redirects:** upstream requests use `redirect: 'manual'`. The only redirects Sedara
  follows are re-validated allowlisted hosts, plus Bluesky PDS blob redirects to
  `*.r2.cloudflarestorage.com` under `/blocks/`. Anything else is a 502, so the allowlist cannot
  be bypassed with a 30x.
- **No buffering:** `new Response(upstream.body, { headers })` pipes bytes directly.
- **Attachment by default:** downloads carry `Content-Disposition: attachment` and media responses
  carry `default-src 'none'; sandbox`.
- **Best-effort rate limits:** per-instance token buckets on every API route. Serverless isolates
  make this approximate; put Cloudflare Rate Limiting or a WAF rule in front for hard quotas.
- **No secrets in the client:** the Drive access token never touches the Sedara server.

## GIF conversion

X stores GIFs as silent MP4 loops. Sedara offers two buttons:

- **Download MP4 (Fast)** — streams the loop immediately.
- **Convert & Download as .GIF** — fetches the MP4 through `/api/download` (so CORS cannot block
  it), loads it into an offscreen `<video>`, samples frames onto a canvas at 15 fps (capped at
  480 px wide, or the original width if smaller), and encodes them with the ~9 KB `gifenc`
  library. No WASM and no CDN downloads. Progress and cancel are wired to the UI, and every
  object URL is revoked when the conversion finishes or is cancelled.

## Known limitations

- **FxTwitter username lookups are currently limited.** Profile requests by `@handle` may return
  “User not found” upstream. Sedara therefore also accepts `id:783214`, bare numeric user IDs, and
  tweet URLs (it reads the author ID from the tweet). The UI explains this in the error message.
- FxTwitter rate limits apply on top of Sedara's own limits. If FxTwitter fails or returns 404,
  tweet metadata automatically falls back to VxTwitter; both sources can still be blocked by X
  for deleted, protected, or age-restricted (18+) posts.
- Media can disappear from X's CDN at any time; the proxy then returns a 404.
- The in-memory rate limiter is per instance, not global.
- `.gif` conversion runs in the browser and is limited by device memory for very long clips.
- Thread unrolling is capped at 20 tweets and follows `replying_to_status`; a deleted parent can make the reader start mid-thread.
- PDF export uses the browser print dialog, so page size and headers depend on the browser.

## Project structure

```
src/
├─ env.ts                  # SvelteKit 3 env declarations
├─ hooks.server.ts         # baseline security headers
├─ lib/
│  ├─ client/              # api, download, zip, counter, fonts, themes, gif, drive, thread, image, xurl, affiliate, avatar
│  ├─ components/          # UI primitives (Icon, UrlForm, TweetPreview, …)
│  ├─ data/                # affiliates.json community directory
│  ├─ server/              # fxtwitter, vx, bsky, normalize, media, proxy, urls, rate-limit, http
│  ├─ parse.ts             # shared URL/ID parsing
│  ├─ snowflake.ts         # ID → timestamp decoding
│  ├─ tools.ts             # navigation metadata
│  └─ types.ts
└─ routes/
   ├─ +layout.svelte       # sidebar shell
   ├─ +page.svelte         # landing page
   ├─ photo/ batch/ video/ gif/ profile/ bsky-media/ thread/ clean/ strip-exif/
   ├─ tweet-to-image/ counter/ id/ fonts/ save/ affiliates/
   └─ api/{tweet,profile,thread,bsky-media,download,media,affiliates}/+server.ts
```

SvelteKit 3 keeps configuration in `vite.config.ts` — there is no `svelte.config.js`. Internal
imports use the `#lib/*` subpath mapping declared in `package.json`.

## Contributing

Issues and pull requests are welcome at [M5Devs/Sedara](https://github.com/M5Devs/Sedara).
Run `npm run check` and `npm run build` before opening a PR.

## License

Sedara is licensed under the **GNU Affero General Public License v3.0**. See
[LICENSE](./LICENSE). If you run a modified version as a network service, the AGPL requires you
to offer its source to users.

Sedara is not affiliated with X Corp. or Bluesky Social PBC. X metadata is provided by FxTwitter
and VxTwitter; Bluesky metadata comes from the public Bluesky API. Media remains the property of
its respective owners.
