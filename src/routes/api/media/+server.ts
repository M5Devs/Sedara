import type { RequestHandler } from '@sveltejs/kit';
import { clientKey, errorResponse } from '#lib/server/http';
import { ProxyError, streamMedia } from '#lib/server/proxy';
import { rateLimit } from '#lib/server/rate-limit';
import { assertAllowedMediaUrl, MediaUrlError } from '#lib/server/urls';

const REQUESTS_PER_MINUTE = 240;

/**
 * Inline counterpart to /api/download, used for previews, <video> playback and
 * client-side PNG/GIF rendering. Same allowlist, `Content-Disposition: inline`.
 */
export const GET: RequestHandler = async ({ url, request, getClientAddress }) => {
  const limit = rateLimit(`media:${clientKey(request, getClientAddress())}`, REQUESTS_PER_MINUTE);
  if (!limit.ok) {
    return errorResponse('Too many media requests. Please slow down.', 429, {
      'retry-after': String(limit.retryAfter)
    });
  }

  let target: URL;
  try {
    target = assertAllowedMediaUrl(url.searchParams.get('url'));
  } catch (error) {
    if (error instanceof MediaUrlError) {
      return errorResponse(error.message, error.status);
    }
    throw error;
  }

  try {
    return await streamMedia(request, target, { inline: true });
  } catch (error) {
    if (error instanceof ProxyError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/media] unexpected error', error);
    return errorResponse('Unexpected error while streaming that media.', 500);
  }
};

export const HEAD: RequestHandler = GET;
