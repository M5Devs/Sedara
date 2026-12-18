import type { RequestHandler } from '@sveltejs/kit';
import { BskyError, fetchBskyPost } from '#lib/server/bsky';
import { fetchTweet, FxTwitterError } from '#lib/server/fxtwitter';
import { clientKey, errorResponse, jsonResponse } from '#lib/server/http';
import { parsePostInput } from '#lib/parse';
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
  const parsed = parsePostInput(input);

  if (!parsed) {
    return errorResponse('Paste an X/Twitter or Bluesky post URL, or a numeric tweet ID.');
  }

  try {
    let tweet =
      parsed.platform === 'x'
        ? await fetchTweet(parsed.id)
        : await fetchBskyPost(parsed.ref.uri);
    if (url.searchParams.get('sizes') === '1') {
      tweet = await withVariantSizes(tweet);
    }
    return jsonResponse({ tweet }, { cacheSeconds: 60 });
  } catch (error) {
    if (error instanceof FxTwitterError || error instanceof BskyError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/tweet] unexpected error', error);
    return errorResponse('Unexpected error while fetching that tweet.', 500);
  }
};
