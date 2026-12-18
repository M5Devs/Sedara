import type { MediaVariant, Tweet } from '#lib/types';
import { assertAllowedMediaUrl } from './urls';

const HEAD_TIMEOUT_MS = 2_500;
const USER_AGENT = 'Sedara/0.1 (open-source, AGPL-3.0)';

type SizeTarget = {
  variant: MediaVariant;
  url: URL;
};

async function fetchContentLength(url: URL): Promise<number | null> {
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      headers: {
        accept: '*/*',
        'accept-encoding': 'identity',
        'user-agent': USER_AGENT
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(HEAD_TIMEOUT_MS)
    });

    if (!response.ok) return null;

    const header = response.headers.get('content-length');
    if (!header) return null;

    const bytes = Number(header);
    return Number.isFinite(bytes) && bytes > 0 ? bytes : null;
  } catch {
    return null;
  }
}

function estimateBytes(duration: number | null, bitrate: number): number | null {
  if (!duration || duration <= 0 || bitrate <= 0) return null;

  const bytes = Math.round((bitrate * duration) / 8);
  return bytes > 0 ? bytes : null;
}

/**
 * Adds exact file sizes to MP4 variants using parallel HEAD requests.
 *
 * Only allowlisted video hosts are queried, and each request is capped at
 * 2.5 seconds. Existing exact sizes (for example a Bluesky blob's declared
 * size) are preserved. When a HEAD request fails or omits `Content-Length`, the
 * size is estimated from `bitrate * duration / 8` and flagged as approximate.
 */
export async function withVariantSizes(tweet: Tweet): Promise<Tweet> {
  const videos = tweet.media.videos;
  if (videos.length === 0) return tweet;

  const targets: SizeTarget[] = [];

  for (const video of videos) {
    for (const variant of video.variants) {
      if (variant.sizeBytes !== null) continue;
      try {
        targets.push({ variant, url: assertAllowedMediaUrl(variant.url) });
      } catch {
        // Ignore malformed or non-allowlisted variant URLs.
      }
    }
  }

  const results = await Promise.allSettled(
    targets.map((target) => fetchContentLength(target.url))
  );

  for (const video of videos) {
    for (const variant of video.variants) {
      if (variant.sizeBytes !== null) continue;
      const estimate = estimateBytes(video.duration, variant.bitrate);
      variant.sizeBytes = estimate;
      variant.sizeEstimated = estimate !== null;
    }
  }

  results.forEach((result, index) => {
    const target = targets[index]!;
    const exact = result.status === 'fulfilled' ? result.value : null;

    if (exact !== null) {
      target.variant.sizeBytes = exact;
      target.variant.sizeEstimated = false;
    }
  });

  return tweet;
}
