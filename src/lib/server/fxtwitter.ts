import type { Profile, Thread, Tweet } from '#lib/types';
import type { FxResponse } from './fx-types';
import { normalizeProfile, normalizeTweet } from './normalize';
import { fetchVxTweet, VxTwitterError } from './vx';

const FX_BASE = 'https://api.fxtwitter.com';
const USER_AGENT = 'Sedara/0.1 (open-source, AGPL-3.0)';
const REQUEST_TIMEOUT_MS = 9_000;
const LOOKUP_FAILED_MESSAGE =
  'That tweet could not be loaded from FxTwitter or VxTwitter. It may have been deleted, protected, or age-restricted (18+); X blocks these posts from logged-out access.';

export type ProfileRef = { kind: 'id'; id: string } | { kind: 'handle'; handle: string };

export class FxTwitterError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'FxTwitterError';
    this.status = status;
  }
}

async function request(path: string): Promise<FxResponse> {
  let response: Response;

  try {
    response = await fetch(`${FX_BASE}${path}`, {
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new FxTwitterError('FxTwitter took too long to respond. Try again.', 504);
    }
    throw new FxTwitterError('Could not reach FxTwitter.', 502);
  }

  let payload: FxResponse | null = null;
  try {
    payload = (await response.json()) as FxResponse;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new FxTwitterError('FxTwitter is rate limiting requests. Try again in a minute.', 429);
    }

    const message = payload?.message ?? `FxTwitter responded with HTTP ${response.status}.`;
    throw new FxTwitterError(message, response.status === 404 ? 404 : 502);
  }

  if (!payload) {
    throw new FxTwitterError('FxTwitter returned an unreadable response.', 502);
  }

  const code = typeof payload.code === 'number' ? payload.code : 200;
  if (code !== 200) {
    const message =
      typeof payload.message === 'string' && payload.message ? payload.message : 'Lookup failed.';
    throw new FxTwitterError(message, code === 404 ? 404 : 502);
  }

  return payload;
}

export async function fetchTweet(id: string): Promise<Tweet> {
  if (!/^\d{1,25}$/.test(id)) {
    throw new FxTwitterError('Tweet IDs must be numeric.', 400);
  }

  let fxError: FxTwitterError;

  try {
    const payload = await request(`/status/${id}`);
    if (payload.tweet) return normalizeTweet(payload.tweet);
    fxError = new FxTwitterError('That tweet could not be found.', 404);
  } catch (error) {
    fxError =
      error instanceof FxTwitterError
        ? error
        : new FxTwitterError('FxTwitter lookup failed.', 502);
  }

  try {
    return await fetchVxTweet(id);
  } catch (error) {
    const vxStatus = error instanceof VxTwitterError ? error.status : 502;
    const status = fxError.status === 404 || vxStatus === 404 ? 404 : 502;
    throw new FxTwitterError(LOOKUP_FAILED_MESSAGE, status);
  }
}

export const MAX_THREAD_TWEETS = 20;

/**
 * Walks the self-reply chain backwards from the last tweet in a thread.
 * Parent lookups that fail after at least one tweet are reported as
 * `incomplete` rather than discarding the whole thread.
 */
export async function fetchThread(id: string, max = MAX_THREAD_TWEETS): Promise<Thread> {
  const tweets: Tweet[] = [];
  const seen = new Set<string>();
  let current: string | null = id;
  let truncated = false;
  let incomplete = false;

  while (current) {
    if (tweets.length >= max) {
      truncated = true;
      break;
    }
    if (seen.has(current)) break;
    seen.add(current);

    let tweet: Tweet;
    try {
      tweet = await fetchTweet(current);
    } catch (error) {
      if (tweets.length === 0) throw error;
      incomplete = true;
      break;
    }

    tweets.push(tweet);
    current = tweet.replyToId;
  }

  tweets.reverse();
  return { tweets, truncated, incomplete };
}

export async function fetchProfile(ref: ProfileRef): Promise<Profile> {
  if (ref.kind === 'id' && !/^\d{1,25}$/.test(ref.id)) {
    throw new FxTwitterError('User IDs must be numeric.', 400);
  }

  if (ref.kind === 'handle' && !/^[A-Za-z0-9_]{1,15}$/.test(ref.handle)) {
    throw new FxTwitterError('That handle is not valid.', 400);
  }

  const path =
    ref.kind === 'id'
      ? `/2/profile/id:${ref.id}`
      : `/2/profile/${encodeURIComponent(ref.handle)}`;

  let payload: FxResponse;

  try {
    payload = await request(path);
  } catch (error) {
    if (error instanceof FxTwitterError && error.status === 404 && ref.kind === 'handle') {
      throw new FxTwitterError(
        `FxTwitter could not resolve @${ref.handle}. Username lookups are limited there right now — try a numeric user ID (id:1234567890) or paste one of the account's tweet URLs.`,
        404
      );
    }
    throw error;
  }

  if (!payload.user) {
    throw new FxTwitterError('That account could not be found.', 404);
  }

  return normalizeProfile(payload.user);
}
