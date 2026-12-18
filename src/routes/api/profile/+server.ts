import type { RequestHandler } from '@sveltejs/kit';
import { BskyError, fetchBskyPost, fetchBskyProfile } from '#lib/server/bsky';
import { fetchProfile, fetchTweet, FxTwitterError } from '#lib/server/fxtwitter';
import { clientKey, errorResponse, jsonResponse } from '#lib/server/http';
import { parseProfileTarget } from '#lib/parse';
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
  const target = parseProfileTarget(input);

  if (!target) {
    return errorResponse('Paste an X or Bluesky handle, profile URL, post URL, or numeric user ID.');
  }

  try {
    let profile;

    if (target.platform === 'x') {
      if (target.kind === 'post') {
        const tweet = await fetchTweet(target.id);
        if (!tweet.author.id) {
          throw new FxTwitterError('Could not read the author of that tweet.', 404);
        }
        profile = await fetchProfile({ kind: 'id', id: tweet.author.id });
      } else {
        profile = await fetchProfile(target.ref);
      }
    } else if (target.kind === 'post') {
      const tweet = await fetchBskyPost(target.ref.uri);
      profile = await fetchBskyProfile(tweet.author.id);
    } else {
      profile = await fetchBskyProfile(target.actor);
    }

    return jsonResponse({ profile }, { cacheSeconds: 120 });
  } catch (error) {
    if (error instanceof FxTwitterError || error instanceof BskyError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/profile] unexpected error', error);
    return errorResponse('Unexpected error while fetching that account.', 500);
  }
};
