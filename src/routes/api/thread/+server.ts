import type { RequestHandler } from '@sveltejs/kit';
import { fetchThread, FxTwitterError, MAX_THREAD_TWEETS } from '#lib/server/fxtwitter';
import { clientKey, errorResponse, jsonResponse } from '#lib/server/http';
import { parseTweetId } from '#lib/parse';
import { rateLimit } from '#lib/server/rate-limit';

const LOOKUPS_PER_MINUTE = 10;

export const GET: RequestHandler = async ({ url, request, getClientAddress }) => {
  const limit = rateLimit(`thread:${clientKey(request, getClientAddress())}`, LOOKUPS_PER_MINUTE);
  if (!limit.ok) {
    return errorResponse('Too many thread lookups. Please slow down for a moment.', 429, {
      'retry-after': String(limit.retryAfter)
    });
  }

  const input = url.searchParams.get('url') ?? url.searchParams.get('id') ?? '';
  const tweetId = parseTweetId(input);

  if (!tweetId) {
    return errorResponse('Paste the URL of the last tweet in a thread.');
  }

  try {
    const thread = await fetchThread(tweetId, MAX_THREAD_TWEETS);
    return jsonResponse({ thread }, { cacheSeconds: 60 });
  } catch (error) {
    if (error instanceof FxTwitterError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/thread] unexpected error', error);
    return errorResponse('Unexpected error while fetching that thread.', 500);
  }
};
