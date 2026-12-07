import type { RequestHandler } from '@sveltejs/kit';
import { fetchProfile, fetchTweet, FxTwitterError } from '#lib/server/fxtwitter';
import { clientKey, errorResponse, jsonResponse } from '#lib/server/http';
import { parseProfileRef, parseTweetId } from '#lib/parse';
import { rateLimit } from '#lib/server/rate-limit';

const LOOKUPS_PER_MINUTE = 40;

export const GET: RequestHandler = async ({ url, request, getClientAddress }) => {
  const limit = rateLimit(`profile:${clientKey(request, getClientAddress())}`, LOOKUPS_PER_MINUTE);
  if (!limit.ok) {
    return errorResponse('Too many lookups. Please slow down for a moment.', 429, {
      'retry-after': String(limit.retryAfter)
    });
  }

  const input = (url.searchParams.get('handle') ?? url.searchParams.get('url') ?? '').trim();
  const tweetId = /^\d{1,25}$/.test(input) ? null : parseTweetId(input);
  const ref = tweetId ? null : parseProfileRef(input);

  if (!tweetId && !ref) {
    return errorResponse('Paste an @handle, profile URL, tweet URL, or numeric user ID.');
  }

  try {
    let profile;

    if (tweetId) {
      const tweet = await fetchTweet(tweetId);
      if (!tweet.author.id) {
        throw new FxTwitterError('Could not read the author of that tweet.', 404);
      }
      profile = await fetchProfile({ kind: 'id', id: tweet.author.id });
    } else if (ref) {
      profile = await fetchProfile(ref);
    }

    return jsonResponse({ profile }, { cacheSeconds: 120 });
  } catch (error) {
    if (error instanceof FxTwitterError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/profile] unexpected error', error);
    return errorResponse('Unexpected error while fetching that account.', 500);
  }
};
