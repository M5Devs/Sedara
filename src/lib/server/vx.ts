import type {
  MediaPhoto,
  MediaVariant,
  MediaVideo,
  Tweet,
  TweetAuthor,
  TweetMedia
} from '#lib/types';
import { parseResolution, resolutionLabel, toFullSizeAvatarUrl, toOriginalPhotoUrl } from './media';
import type { VxRawMedia, VxRawTweet } from './vx-types';

const VX_BASE = 'https://api.vxtwitter.com';
const USER_AGENT = 'Sedara/0.1 (open-source, AGPL-3.0)';
const REQUEST_TIMEOUT_MS = 9_000;
const MAX_QUOTE_DEPTH = 4;

export class VxTwitterError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'VxTwitterError';
    this.status = status;
  }
}

function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function vxPhoto(raw: VxRawMedia): MediaPhoto | null {
  const url = safeHttpUrl(raw.url);
  if (!url) return null;

  return {
    kind: 'photo',
    url,
    originalUrl: toOriginalPhotoUrl(url),
    width: raw.size?.width ?? null,
    height: raw.size?.height ?? null,
    altText: raw.altText ?? null
  };
}

function vxVideo(raw: VxRawMedia, kind: 'video' | 'gif'): MediaVideo | null {
  const url = safeHttpUrl(raw.url);
  if (!url) return null;

  const width = raw.size?.width ?? null;
  const height = raw.size?.height ?? null;
  const resolution = width && height ? { width, height } : parseResolution(url);
  const variant: MediaVariant = {
    url,
    bitrate: 0,
    container: 'mp4',
    resolution,
    label: resolutionLabel(resolution),
    sizeBytes: null,
    sizeEstimated: false
  };

  return {
    kind,
    id: raw.id_str ?? url,
    type: kind,
    url,
    thumbnailUrl: safeHttpUrl(raw.thumbnail_url),
    width,
    height,
    duration: raw.duration_millis && raw.duration_millis > 0 ? raw.duration_millis / 1000 : null,
    format: null,
    variants: [variant],
    best: variant
  };
}

function buildVxMedia(raw: VxRawTweet): TweetMedia {
  const all: Array<MediaPhoto | MediaVideo> = [];

  for (const item of raw.media_extended ?? []) {
    const type = item.type?.toLowerCase();
    const media = type === 'image' ? vxPhoto(item) : vxVideo(item, type === 'gif' ? 'gif' : 'video');
    if (media) all.push(media);
  }

  return {
    photos: all.filter((item): item is MediaPhoto => item.kind === 'photo'),
    videos: all.filter((item): item is MediaVideo => item.kind === 'video'),
    gifs: all.filter((item): item is MediaVideo => item.kind === 'gif'),
    all
  };
}

function normalizeVxAuthor(raw: VxRawTweet): TweetAuthor {
  const screenName = (raw.user_screen_name ?? '').replace(/^@/, '');
  const verified = Boolean(raw.user_verified);

  return {
    id: '',
    name: raw.user_name || screenName || 'Unknown',
    screenName,
    url: screenName ? `https://x.com/${screenName}` : 'https://x.com',
    avatarUrl: toFullSizeAvatarUrl(raw.user_profile_image_url),
    bannerUrl: null,
    description: '',
    location: '',
    website: null,
    joined: null,
    followers: null,
    following: null,
    likes: null,
    tweets: null,
    mediaCount: null,
    verified,
    verification: verified ? 'blue' : null,
    affiliation: null,
    squareAvatar: false,
    protected: false
  };
}

export function normalizeVxTweet(raw: VxRawTweet, depth = 0): Tweet {
  const id = String(raw.tweetID ?? '');
  const screenName = (raw.user_screen_name ?? '').replace(/^@/, '');
  const quote =
    depth < MAX_QUOTE_DEPTH && raw.qrt?.tweetID
      ? normalizeVxTweet(raw.qrt, depth + 1)
      : null;
  const replyToHandle = (raw.replyingTo ?? '').replace(/^@/, '') || null;
  const replyToId = raw.replyingToID ? String(raw.replyingToID) : null;

  return {
    platform: 'x',
    id,
    uri: null,
    url: raw.tweetURL ?? (screenName && id ? `https://x.com/${screenName}/status/${id}` : ''),
    text: raw.text ?? '',
    createdAt: raw.date ?? null,
    createdAtTimestamp: raw.date_epoch ?? null,
    lang: raw.lang ?? null,
    source: null,
    possiblySensitive: Boolean(raw.possibly_sensitive),
    replyToId,
    replyToHandle,
    author: normalizeVxAuthor(raw),
    stats: {
      replies: raw.replies ?? null,
      retweets: raw.retweets ?? null,
      likes: raw.likes ?? null,
      quotes: null,
      bookmarks: null,
      views: null
    },
    media: buildVxMedia(raw),
    linkCard: null,
    quote
  };
}

export async function fetchVxTweet(id: string): Promise<Tweet> {
  let response: Response;

  try {
    response = await fetch(`${VX_BASE}/i/status/${id}`, {
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new VxTwitterError('VxTwitter took too long to respond.', 504);
    }
    throw new VxTwitterError('Could not reach VxTwitter.', 502);
  }

  if (!response.ok) {
    throw new VxTwitterError(
      `VxTwitter responded with HTTP ${response.status}.`,
      response.status === 404 ? 404 : 502
    );
  }

  let payload: VxRawTweet | null = null;
  try {
    payload = (await response.json()) as VxRawTweet;
  } catch {
    payload = null;
  }

  if (!payload || typeof payload !== 'object' || !payload.tweetID) {
    throw new VxTwitterError('VxTwitter did not return a tweet.', 404);
  }

  return normalizeVxTweet(payload);
}
