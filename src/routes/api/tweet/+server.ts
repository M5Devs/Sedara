import type { RequestHandler } from '@sveltejs/kit';
import { fetchTweet, FxTwitterError } from '#lib/server/fxtwitter';
import { clientKey, errorResponse, jsonResponse } from '#lib/server/http';
import { parseTweetId } from '#lib/parse';
import { rateLimit } from '#lib/server/rate-limit';
import { withVariantSizes } from '#lib/server/sizes';

const LOOKUPS_PER_MINUTE = 40;

export const GET: RequestHandler = async ({ url, request, getClientAddress }) => {
  const limit = rateLimit(`tweet:${clientKey(request, getClientAddress())}`, LOOKUPS_PER_MINUTE);
  if (!limit.ok) {
    return errorResponse('Too many lookups. Please slow down for a moment.', 429, {
      'retry-after': String(limit.retryAfter)
    });
  }

  const input = url.searchParams.get('url') ?? url.searchParams.get('id') ?? '';
  const tweetId = parseTweetId(input);

  if (!tweetId) {
    return errorResponse('Paste a tweet URL or a numeric tweet ID.');
  }

  try {
    let tweet = await fetchTweet(tweetId);
    if (url.searchParams.get('sizes') === '1') {
      tweet = await withVariantSizes(tweet);
    }
    return jsonResponse({ tweet }, { cacheSeconds: 60 });
  } catch (error) {
    if (error instanceof FxTwitterError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/tweet] unexpected error', error);
    return errorResponse('Unexpected error while fetching that tweet.', 500);
  }
};
