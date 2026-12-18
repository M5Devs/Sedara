/**
 * Shared X/Twitter input parsing. Runs on both the server (API routes) and the
 * client (ID Finder), so it must stay free of platform-specific APIs.
 */
const TWITTER_HOSTS = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'm.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
  'm.twitter.com',
  'fxtwitter.com',
  'www.fxtwitter.com',
  'vxtwitter.com',
  'fixupx.com',
  'nitter.net'
]);

const RESERVED_PROFILE_PATHS = new Set([
  'home',
  'explore',
  'search',
  'settings',
  'i',
  'intent',
  'share',
  'hashtag',
  'notifications',
  'messages',
  'compose',
  'login',
  'logout',
  'signup',
  'tos',
  'privacy',
  'about',
  'jobs',
  'help',
  'status'
]);

function parseUrlLike(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
}

/** Accepts a tweet URL, a bare numeric ID, or a `status/123` path. */
export function parseTweetId(input: string): string | null {
  const trimmed = input.trim();
  if (/^\d{1,25}$/.test(trimmed)) return trimmed;

  const url = parseUrlLike(trimmed);
  if (!url || !TWITTER_HOSTS.has(url.hostname.toLowerCase())) return null;

  const match =
    url.pathname.match(/\/status(?:es)?\/(\d{1,25})/i) ??
    url.pathname.match(/^\/i\/(?:web\/)?status\/(\d{1,25})/i);

  return match?.[1] ?? null;
}

/** Accepts `@handle`, `handle`, or a profile URL. */
export function parseHandle(input: string): string | null {
  const trimmed = input.trim().replace(/^@/, '');
  if (/^[A-Za-z0-9_]{1,15}$/.test(trimmed)) return trimmed;

  const url = parseUrlLike(input.trim());
  if (!url || !TWITTER_HOSTS.has(url.hostname.toLowerCase())) return null;

  const segment = url.pathname.split('/').filter(Boolean)[0];
  if (!segment || RESERVED_PROFILE_PATHS.has(segment.toLowerCase())) return null;
  if (!/^[A-Za-z0-9_]{1,15}$/.test(segment)) return null;

  return segment;
}

export function isTwitterHost(hostname: string): boolean {
  return TWITTER_HOSTS.has(hostname.toLowerCase());
}

export type ProfileRef = { kind: 'id'; id: string } | { kind: 'handle'; handle: string };

/**
 * Profile lookups accept `id:783214`, a bare numeric user ID, `@handle`, a
 * handle, or a profile URL. Tweet URLs are handled separately by the caller
 * (the tweet's author ID is a reliable fallback while FxTwitter's username
 * lookup is unavailable).
 */
export function parseProfileRef(input: string): ProfileRef | null {
  const trimmed = input.trim();

  const prefixed = trimmed.match(/^id:(\d{1,25})$/i);
  if (prefixed) return { kind: 'id', id: prefixed[1] };

  if (/^\d{1,25}$/.test(trimmed)) return { kind: 'id', id: trimmed };

  const handle = parseHandle(trimmed);
  return handle ? { kind: 'handle', handle } : null;
}


const BLUESKY_HOSTS = new Set(['bsky.app', 'www.bsky.app']);
const BSKY_HANDLE = /^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/;
const BSKY_DID = /^did:(?:plc|web):[A-Za-z0-9._:%-]+$/;
const BSKY_RKEY = /^[A-Za-z0-9._~:-]{1,512}$/;

export type BskyPostRef = {
  uri: string;
  actor: string;
  rkey: string;
};

export type ParsedPost =
  | { platform: 'x'; id: string }
  | { platform: 'bluesky'; ref: BskyPostRef };

export type ParsedProfileTarget =
  | { platform: 'x'; kind: 'profile'; ref: ProfileRef }
  | { platform: 'x'; kind: 'post'; id: string }
  | { platform: 'bluesky'; kind: 'profile'; actor: string }
  | { platform: 'bluesky'; kind: 'post'; ref: BskyPostRef };

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function cleanBskyActor(value: string): string | null {
  const actor = value.trim().replace(/^@/, '');
  if (!actor) return null;
  if (BSKY_DID.test(actor)) return actor;
  if (BSKY_HANDLE.test(actor) && actor.includes('.')) return actor;
  return null;
}

export function parseBlueskyPostRef(input: string): BskyPostRef | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const at = trimmed.match(/^at:\/\/([^/]+)\/app\.bsky\.feed\.post\/([^/?#]+)$/i);
  if (at) {
    const actor = cleanBskyActor(at[1]!);
    const rkey = at[2]!;
    if (!actor || !BSKY_RKEY.test(rkey)) return null;
    return { uri: `at://${actor}/app.bsky.feed.post/${rkey}`, actor, rkey };
  }

  const url = parseUrlLike(trimmed);
  if (!url || !BLUESKY_HOSTS.has(url.hostname.toLowerCase())) return null;

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length !== 4 || parts[0]!.toLowerCase() !== 'profile' || parts[2]!.toLowerCase() !== 'post') {
    return null;
  }

  const actor = cleanBskyActor(safeDecode(parts[1]!) ?? '');
  const rkey = safeDecode(parts[3]!);
  if (!actor || !rkey || !BSKY_RKEY.test(rkey)) return null;

  return { uri: `at://${actor}/app.bsky.feed.post/${rkey}`, actor, rkey };
}

export function parseBlueskyProfileActor(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const prefixed = trimmed.match(/^(?:bsky|bluesky):(.+)$/i);
  if (prefixed) return cleanBskyActor(prefixed[1]!);

  if (/^did:/i.test(trimmed)) return cleanBskyActor(trimmed);

  const bare = cleanBskyActor(trimmed);
  if (bare) return bare;

  const at = trimmed.match(/^at:\/\/([^/]+)\/?$/i);
  if (at) return cleanBskyActor(at[1]!);

  const url = parseUrlLike(trimmed);
  if (!url || !BLUESKY_HOSTS.has(url.hostname.toLowerCase())) return null;

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length !== 2 || parts[0]!.toLowerCase() !== 'profile') return null;

  return cleanBskyActor(safeDecode(parts[1]!) ?? '');
}

export function parsePostInput(input: string): ParsedPost | null {
  const tweetId = parseTweetId(input);
  if (tweetId) return { platform: 'x', id: tweetId };

  const ref = parseBlueskyPostRef(input);
  return ref ? { platform: 'bluesky', ref } : null;
}

export function parseProfileTarget(input: string): ParsedProfileTarget | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^(?:bsky|bluesky):/i.test(trimmed)) {
    const actor = parseBlueskyProfileActor(trimmed);
    return actor ? { platform: 'bluesky', kind: 'profile', actor } : null;
  }

  const bskyPost = parseBlueskyPostRef(trimmed);
  if (bskyPost) return { platform: 'bluesky', kind: 'post', ref: bskyPost };

  const bskyProfile = parseBlueskyProfileActor(trimmed);
  if (bskyProfile) return { platform: 'bluesky', kind: 'profile', actor: bskyProfile };

  if (/^@[^.]*$/.test(trimmed)) {
    const ref = parseProfileRef(trimmed);
    return ref ? { platform: 'x', kind: 'profile', ref } : null;
  }

  const tweetId = parseTweetId(trimmed);
  if (tweetId) return { platform: 'x', kind: 'post', id: tweetId };

  const ref = parseProfileRef(trimmed);
  return ref ? { platform: 'x', kind: 'profile', ref } : null;
}
