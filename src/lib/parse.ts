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
