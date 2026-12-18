import type {
  MediaPhoto,
  MediaVariant,
  MediaVideo,
  Profile,
  Tweet,
  TweetAuthor,
  TweetLinkCard,
  TweetMedia
} from '#lib/types';
import type {
  BskyAuthorFeedResponse,
  BskyEmbedExternalView,
  BskyEmbedImage,
  BskyEmbedRecordView,
  BskyEmbedRecordWithMediaView,
  BskyEmbedVideoView,
  BskyEmbedView,
  BskyFeedItem,
  BskyBlobRef,
  BskyPostRecord,
  BskyPostThreadResponse,
  BskyPostView,
  BskyProfile,
  BskyProfileResponse,
  BskyViewRecord
} from './bsky-types';
import { parseBlueskyPostRef } from '#lib/parse';
import { resolutionLabel } from './media';
import { isAllowedMediaHost } from './urls';

const BSKY_API = 'https://public.api.bsky.app/xrpc';
const PLC_DIRECTORY = 'https://plc.directory';
const BSKY_SOCIAL = 'https://bsky.social';
const USER_AGENT = 'Sedara/0.1 (open-source, AGPL-3.0)';
const REQUEST_TIMEOUT_MS = 9_000;
const PDS_TIMEOUT_MS = 4_000;
const MAX_QUOTE_DEPTH = 3;

const pdsCache = new Map<string, string>();

export class BskyError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'BskyError';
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

function unixSeconds(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
}

function rkeyFromUri(uri: string): string {
  return uri.split('/').filter(Boolean).pop() ?? '';
}

function bskyPostUrl(handle: string, rkey: string): string {
  return handle ? `https://bsky.app/profile/${handle}/post/${rkey}` : '';
}

function bskyProfileUrl(handle: string): string {
  return handle ? `https://bsky.app/profile/${handle}` : 'https://bsky.app';
}

function isSensitive(labels: Array<{ val?: string }> | undefined): boolean {
  const sensitive = new Set(['porn', 'sexual', 'nudity', 'graphic-media', 'gore']);
  return Boolean(labels?.some((label) => label.val && sensitive.has(label.val)));
}

async function bskyGet<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BSKY_API}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new BskyError('Bluesky took too long to respond.', 504);
    }
    throw new BskyError('Could not reach the Bluesky public API.', 502);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : `Bluesky responded with HTTP ${response.status}.`;
    throw new BskyError(message, response.status === 404 ? 404 : 502);
  }

  if (!payload || typeof payload !== 'object') {
    throw new BskyError('Bluesky returned an unreadable response.', 502);
  }

  return payload as T;
}

function pdsFromDidDocument(document: unknown): string | null {
  if (!document || typeof document !== 'object') return null;
  const services = (document as { service?: unknown }).service;
  if (!Array.isArray(services)) return null;

  for (const service of services) {
    if (!service || typeof service !== 'object') continue;
    const entry = service as { id?: string; type?: string; serviceEndpoint?: string };
    const isPds =
      entry.id === '#atproto_pds' ||
      entry.id?.endsWith('#atproto_pds') ||
      entry.type === 'AtprotoPersonalDataServer';
    if (!isPds || !entry.serviceEndpoint) continue;

    try {
      const endpoint = new URL(entry.serviceEndpoint);
      if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) continue;
      if (endpoint.port && endpoint.port !== '443') continue;
      if (endpoint.hostname.endsWith('.') || !isAllowedMediaHost(endpoint.hostname)) continue;
      return endpoint.origin;
    } catch {
      continue;
    }
  }

  return null;
}

async function fetchPdsDocument(url: URL): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT
      },
      signal: AbortSignal.timeout(PDS_TIMEOUT_MS)
    });
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

/** Resolves an author's PDS, preferring plc.directory and falling back to bsky.social. */
export async function resolvePds(did: string): Promise<string> {
  if (!did) return BSKY_SOCIAL;
  const cached = pdsCache.get(did);
  if (cached) return cached;

  let pds: string | null = null;

  if (did.startsWith('did:plc:')) {
    const document = await fetchPdsDocument(
      new URL(`${PLC_DIRECTORY}/${encodeURIComponent(did)}`)
    );
    pds = pdsFromDidDocument(document);
  }

  if (!pds) {
    const describe = await fetchPdsDocument(
      new URL(
        `${BSKY_SOCIAL}/xrpc/com.atproto.repo.describeRepo?${new URLSearchParams({ repo: did })}`
      )
    );
    pds = pdsFromDidDocument(
      describe && typeof describe === 'object'
        ? (describe as { didDoc?: unknown }).didDoc
        : null
    );
  }

  const resolved = pds ?? BSKY_SOCIAL;
  pdsCache.set(did, resolved);
  return resolved;
}

function bskyBlobUrl(pds: string, did: string, cid: string): string {
  const params = new URLSearchParams({ did, cid });
  return `${pds}/xrpc/com.atproto.sync.getBlob?${params.toString()}`;
}

function normalizeBskyAuthor(profile: BskyProfile | undefined): TweetAuthor {
  const handle = (profile?.handle ?? '').replace(/^@/, '');
  const did = profile?.did ?? '';

  return {
    id: did,
    name: profile?.displayName?.trim() || handle || did || 'Unknown',
    screenName: handle,
    url: bskyProfileUrl(handle || did),
    avatarUrl: safeHttpUrl(profile?.avatar) ?? '',
    bannerUrl: safeHttpUrl(profile?.banner),
    description: profile?.description ?? '',
    location: '',
    website: null,
    joined: profile?.createdAt ?? null,
    followers: profile?.followersCount ?? null,
    following: profile?.followsCount ?? null,
    likes: null,
    tweets: profile?.postsCount ?? null,
    mediaCount: null,
    verified: false,
    verification: null,
    affiliation: null,
    squareAvatar: false,
    protected: false
  };
}

export function normalizeBskyProfile(profile: BskyProfile): Profile {
  const avatar = safeHttpUrl(profile.avatar) ?? '';
  const banner = safeHttpUrl(profile.banner);

  return {
    platform: 'bluesky',
    user: normalizeBskyAuthor(profile),
    avatar: { thumbnail: avatar, full: avatar },
    banner: banner ? { full: banner } : null
  };
}

function bskyPhoto(image: BskyEmbedImage): MediaPhoto | null {
  const full = safeHttpUrl(image.fullsize ?? image.thumb);
  if (!full) return null;

  return {
    kind: 'photo',
    url: full,
    originalUrl: full,
    width: image.aspectRatio?.width ?? null,
    height: image.aspectRatio?.height ?? null,
    altText: image.alt?.trim() || null,
    extension: 'webp'
  };
}

function rawVideoBlob(record: BskyPostRecord | undefined): BskyBlobRef | null {
  const embed = record?.embed;
  if (!embed) return null;
  if (embed.$type === 'app.bsky.embed.video') return embed.video ?? null;
  if (embed.$type === 'app.bsky.embed.recordWithMedia') return embed.media?.video ?? null;
  return null;
}

async function bskyVideo(
  embed: BskyEmbedVideoView,
  source: { author: BskyProfile; record: BskyPostRecord }
): Promise<MediaVideo | null> {
  const blob = rawVideoBlob(source.record);
  const cid = embed.cid ?? blob?.ref?.$link;
  if (!cid) return null;

  const did = source.author.did ?? '';
  const pds = await resolvePds(did);
  const url = bskyBlobUrl(pds, did, cid);
  const width = embed.aspectRatio?.width ?? null;
  const height = embed.aspectRatio?.height ?? null;
  const resolution = width && height ? { width, height } : null;
  const variant: MediaVariant = {
    url,
    bitrate: 0,
    container: 'mp4',
    resolution,
    label: resolutionLabel(resolution),
    sizeBytes: blob?.size && blob.size > 0 ? blob.size : null,
    sizeEstimated: false
  };

  return {
    kind: 'video',
    id: cid,
    type: 'video',
    url,
    thumbnailUrl: safeHttpUrl(embed.thumbnail),
    width,
    height,
    duration: null,
    format: 'mp4',
    variants: [variant],
    best: variant
  };
}

function bskyLinkCard(embed: BskyEmbedView | undefined): TweetLinkCard | null {
  if (!embed) return null;
  if (embed.$type === 'app.bsky.embed.recordWithMedia#view') {
    return bskyLinkCard((embed as BskyEmbedRecordWithMediaView).media);
  }
  if (embed.$type !== 'app.bsky.embed.external#view') return null;

  const external = (embed as BskyEmbedExternalView).external;
  const url = safeHttpUrl(external?.uri);
  if (!url) return null;

  let domain = 'link';
  try {
    domain = new URL(url).hostname;
  } catch {
    // keep the generic label
  }

  return {
    url,
    title: external?.title?.trim() || external?.description?.trim() || url,
    domain,
    imageUrl: safeHttpUrl(external?.thumb),
    imageWidth: null,
    imageHeight: null
  };
}

function extractQuote(embed: BskyEmbedView | undefined): BskyViewRecord | null {
  if (!embed) return null;

  if (embed.$type === 'app.bsky.embed.record#view') {
    const record = (embed as BskyEmbedRecordView).record;
    return record && 'uri' in record && 'author' in record ? (record as BskyViewRecord) : null;
  }

  if (embed.$type === 'app.bsky.embed.recordWithMedia#view') {
    const record = (embed as BskyEmbedRecordWithMediaView).record?.record;
    return record && 'uri' in record && 'author' in record ? (record as BskyViewRecord) : null;
  }

  return null;
}

type BskyMediaSource = {
  author: BskyProfile;
  record: BskyPostRecord;
  embed?: BskyEmbedView;
};

async function buildBskyMedia(source: BskyMediaSource): Promise<TweetMedia> {
  const all: Array<MediaPhoto | MediaVideo> = [];
  const embed = source.embed;

  if (embed?.$type === 'app.bsky.embed.images#view') {
    for (const image of (embed as { images?: BskyEmbedImage[] }).images ?? []) {
      const photo = bskyPhoto(image);
      if (photo) all.push(photo);
    }
  } else if (embed?.$type === 'app.bsky.embed.video#view') {
    const video = await bskyVideo(embed as BskyEmbedVideoView, source);
    if (video) all.push(video);
  } else if (embed?.$type === 'app.bsky.embed.recordWithMedia#view') {
    const media = (embed as BskyEmbedRecordWithMediaView).media;
    if (media) {
      const nested = await buildBskyMedia({ ...source, embed: media });
      all.push(...nested.all);
    }
  }

  return {
    photos: all.filter((item): item is MediaPhoto => item.kind === 'photo'),
    videos: all.filter((item): item is MediaVideo => item.kind === 'video'),
    gifs: [],
    all
  };
}

async function normalizeBskyViewRecord(record: BskyViewRecord): Promise<Tweet> {
  const author = normalizeBskyAuthor(record.author);
  const rkey = rkeyFromUri(record.uri);
  const embed = record.embeds?.[0];
  const source: BskyMediaSource = {
    author: record.author,
    record: record.value,
    embed
  };

  return {
    platform: 'bluesky',
    id: rkey,
    uri: record.uri,
    url: bskyPostUrl(author.screenName || author.id, rkey),
    text: record.value.text ?? '',
    createdAt: record.value.createdAt ?? null,
    createdAtTimestamp: unixSeconds(record.value.createdAt),
    lang: record.value.langs?.[0] ?? null,
    source: null,
    possiblySensitive: isSensitive(record.labels),
    replyToId: null,
    replyToHandle: null,
    author,
    stats: {
      replies: record.replyCount ?? null,
      retweets: record.repostCount ?? null,
      likes: record.likeCount ?? null,
      quotes: record.quoteCount ?? null,
      bookmarks: record.bookmarkCount ?? null,
      views: null
    },
    media: await buildBskyMedia(source),
    linkCard: bskyLinkCard(embed),
    quote: null
  };
}

export async function normalizeBskyPost(
  post: BskyPostView,
  parent?: BskyPostView | null,
  depth = 0
): Promise<Tweet> {
  const author = normalizeBskyAuthor(post.author);
  const rkey = rkeyFromUri(post.uri);
  const quoteView = depth < MAX_QUOTE_DEPTH ? extractQuote(post.embed) : null;
  const source: BskyMediaSource = {
    author: post.author,
    record: post.record,
    embed: post.embed
  };

  return {
    platform: 'bluesky',
    id: rkey,
    uri: post.uri,
    url: bskyPostUrl(author.screenName || author.id, rkey),
    text: post.record.text ?? '',
    createdAt: post.record.createdAt ?? null,
    createdAtTimestamp: unixSeconds(post.record.createdAt),
    lang: post.record.langs?.[0] ?? null,
    source: null,
    possiblySensitive: isSensitive(post.labels),
    replyToId: parent?.uri ?? post.record.reply?.parent?.uri ?? null,
    replyToHandle: parent?.author?.handle ?? null,
    author,
    stats: {
      replies: post.replyCount ?? null,
      retweets: post.repostCount ?? null,
      likes: post.likeCount ?? null,
      quotes: post.quoteCount ?? null,
      bookmarks: post.bookmarkCount ?? null,
      views: null
    },
    media: await buildBskyMedia(source),
    linkCard: bskyLinkCard(post.embed),
    quote: quoteView ? await normalizeBskyViewRecord(quoteView) : null
  };
}

export async function fetchBskyPost(input: string): Promise<Tweet> {
  const uri = parseBlueskyPostRef(input)?.uri ?? input;
  const data = await bskyGet<BskyPostThreadResponse>('/app.bsky.feed.getPostThread', {
    uri,
    depth: '0',
    parentHeight: '1'
  });
  const thread = data.thread;
  if (!thread?.post) {
    throw new BskyError('That Bluesky post could not be found.', 404);
  }

  const tweet = await normalizeBskyPost(thread.post, thread.parent?.post ?? null);

  if (tweet.author.id && tweet.author.followers === null) {
    try {
      const profile = await fetchBskyProfile(tweet.author.id);
      tweet.author = { ...profile.user, avatarUrl: tweet.author.avatarUrl || profile.user.avatarUrl };
    } catch {
      // Keep the lightweight author embedded in the thread response.
    }
  }

  return tweet;
}

export async function fetchBskyProfile(actor: string): Promise<Profile> {
  const profile = await bskyGet<BskyProfileResponse>('/app.bsky.actor.getProfile', { actor });
  if (!profile.did) {
    throw new BskyError('That Bluesky account could not be found.', 404);
  }
  return normalizeBskyProfile(profile);
}

export async function fetchBskyAuthorFeed(
  actor: string,
  cursor?: string | null
): Promise<{ posts: Tweet[]; cursor: string | null }> {
  const params: Record<string, string> = {
    actor,
    limit: '50',
    filter: 'posts_with_media'
  };
  if (cursor) params.cursor = cursor;

  const data = await bskyGet<BskyAuthorFeedResponse>('/app.bsky.feed.getAuthorFeed', params);
  const posts = await Promise.all(
    (data.feed ?? []).map((item: BskyFeedItem) => normalizeBskyPost(item.post))
  );

  return { posts, cursor: data.cursor ?? null };
}
