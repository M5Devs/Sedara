import type { MediaPhoto, MediaVariant, MediaVideo, TweetMedia } from '#lib/types';
import type { FxRawMedia, FxRawTweet, FxRawVariant } from './fx-types';

const AVATAR_SIZE_SUFFIX = /_(normal|mini|bigger|\d{2,4}x\d{2,4})(\.[A-Za-z0-9]+)?$/i;
const RESOLUTION_PATTERN = /\/(\d{2,5})x(\d{2,5})(?=[/?#]|$)/;

/** Forces `?name=orig` so X returns the untouched upload. */
export function toOriginalPhotoUrl(raw: string): string {
  try {
    const url = new URL(raw);
    url.searchParams.set('name', 'orig');
    return url.toString();
  } catch {
    return raw;
  }
}

/** `avatar_normal.jpg` → `avatar.jpg`; `avatar_200x200.jpg` → `avatar.jpg`. */
export function toFullSizeAvatarUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  try {
    const url = new URL(raw);
    url.pathname = url.pathname.replace(AVATAR_SIZE_SUFFIX, '$2');
    return url.toString();
  } catch {
    return raw;
  }
}

/** FxTwitter returns the banner base path; the 1500x500 crop lives one segment deeper. */
export function toFullBannerUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.hostname !== 'pbs.twimg.com' || !url.pathname.startsWith('/profile_banners/')) {
      return null;
    }
    url.pathname = `${url.pathname.replace(/(?:\/\d{2,5}x\d{2,5})+$/, '')}/1500x500`;
    return url.toString();
  } catch {
    return null;
  }
}

/** Reads `1280x720` out of a video URL such as `.../avc1/1280x720/clip.mp4`. */
export function parseResolution(rawUrl: string): { width: number; height: number } | null {
  const match = rawUrl.match(RESOLUTION_PATTERN);
  if (!match) return null;

  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }

  return { width, height };
}

export function resolutionLabel(resolution: { width: number; height: number } | null): string {
  if (!resolution) return 'Source';
  return `${Math.min(resolution.width, resolution.height)}p`;
}

function isMp4(variant: FxRawVariant): boolean {
  if (!variant.url) return false;
  if (variant.content_type === 'video/mp4') return true;
  return /\.mp4(?:\?|$)/i.test(variant.url);
}

export function buildVideo(raw: FxRawMedia): MediaVideo | null {
  if (!raw.url && !raw.variants?.length) return null;

  const seen = new Set<string>();
  const variants: MediaVariant[] = (raw.variants ?? [])
    .filter(isMp4)
    .map((variant) => {
      const url = variant.url as string;
      const resolution =
        parseResolution(url) ??
        (raw.width && raw.height ? { width: raw.width, height: raw.height } : null);
      return {
        url,
        bitrate: variant.bitrate ?? 0,
        container: 'mp4' as const,
        resolution,
        label: resolutionLabel(resolution),
        sizeBytes: null,
        sizeEstimated: false
      };
    })
    .filter((variant) => {
      if (seen.has(variant.url)) return false;
      seen.add(variant.url);
      return true;
    })
    .sort((a, b) => b.bitrate - a.bitrate);

  // Some payloads only expose the top-quality URL.
  if (variants.length === 0 && raw.url && /\.mp4(?:\?|$)/i.test(raw.url)) {
    const resolution =
      raw.width && raw.height ? { width: raw.width, height: raw.height } : parseResolution(raw.url);
    variants.push({
      url: raw.url,
      bitrate: 0,
      container: 'mp4',
      resolution,
      label: resolutionLabel(resolution),
      sizeBytes: null,
      sizeEstimated: false
    });
  }

  if (variants.length === 0) return null;

  const isGif = raw.type === 'gif' || raw.type === 'animated_gif';

  return {
    kind: isGif ? 'gif' : 'video',
    id: raw.id ?? variants[0]!.url,
    type: raw.type ?? 'video',
    url: raw.url ?? variants[0]!.url,
    thumbnailUrl: raw.thumbnail_url ?? null,
    width: raw.width ?? null,
    height: raw.height ?? null,
    duration: raw.duration ?? null,
    format: raw.format ?? null,
    variants,
    best: variants[0] ?? null
  };
}

export function buildPhoto(raw: FxRawMedia): MediaPhoto | null {
  if (!raw.url) return null;

  return {
    kind: 'photo',
    url: raw.url,
    originalUrl: toOriginalPhotoUrl(raw.url),
    width: raw.width ?? null,
    height: raw.height ?? null,
    altText: raw.altText ?? null
  };
}

export function buildMedia(raw: FxRawTweet['media']): TweetMedia {
  const seen = new Set<string>();
  const items = [...(raw?.all ?? []), ...(raw?.photos ?? []), ...(raw?.videos ?? [])].filter(
    (item) => {
      const key = item.url ?? item.id ?? '';
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }
  );

  const photos = items
    .filter((item) => item.type === 'photo')
    .map(buildPhoto)
    .filter((photo): photo is MediaPhoto => photo !== null);

  const videos = items
    .filter((item) => item.type !== 'photo' && item.type !== 'gif' && item.type !== 'animated_gif')
    .map(buildVideo)
    .filter((video): video is MediaVideo => video !== null);

  const gifs = items
    .filter((item) => item.type === 'gif' || item.type === 'animated_gif')
    .map(buildVideo)
    .filter((video): video is MediaVideo => video !== null);

  return {
    photos,
    videos,
    gifs,
    all: [...photos, ...videos, ...gifs]
  };
}
