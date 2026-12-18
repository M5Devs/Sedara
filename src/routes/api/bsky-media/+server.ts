import type { RequestHandler } from '@sveltejs/kit';
import { BskyError, fetchBskyAuthorFeed, fetchBskyProfile } from '#lib/server/bsky';
import { clientKey, errorResponse, jsonResponse } from '#lib/server/http';
import { parseBlueskyProfileActor } from '#lib/parse';
import { rateLimit } from '#lib/server/rate-limit';

const LOOKUPS_PER_MINUTE = 30;

export const GET: RequestHandler = async ({ url, request, getClientAddress }) => {
  const limit = rateLimit(`bsky-media:${clientKey(request, getClientAddress())}`, LOOKUPS_PER_MINUTE);
  if (!limit.ok) {
    return errorResponse('Too many media-grid lookups. Please slow down for a moment.', 429, {
      'retry-after': String(limit.retryAfter)
    });
  }

  const input = (url.searchParams.get('actor') ?? url.searchParams.get('url') ?? '').trim();
  const actor = parseBlueskyProfileActor(input);
  const cursor = url.searchParams.get('cursor');

  if (!actor) {
    return errorResponse('Paste a Bluesky @handle, DID, or profile URL.');
  }

  try {
    const [profile, page] = await Promise.all([
      fetchBskyProfile(actor),
      fetchBskyAuthorFeed(actor, cursor)
    ]);

    return jsonResponse(
      { profile, posts: page.posts, cursor: page.cursor },
      { cacheSeconds: cursor ? 30 : 60 }
    );
  } catch (error) {
    if (error instanceof BskyError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/bsky-media] unexpected error', error);
    return errorResponse('Unexpected error while fetching that Bluesky media grid.', 500);
  }
};
