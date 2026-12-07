import type { RequestHandler } from '@sveltejs/kit';
import { clientKey, errorResponse } from '#lib/server/http';
import { ProxyError, streamMedia } from '#lib/server/proxy';
import { rateLimit } from '#lib/server/rate-limit';
import { assertAllowedMediaUrl, MediaUrlError } from '#lib/server/urls';

const DOWNLOADS_PER_MINUTE = 120;

/**
 * Attachment-only streaming proxy.
 *
 * Only pbs.twimg.com and video.twimg.com are accepted, and the upstream body is
 * piped straight through — nothing is buffered in memory.
 */
export const GET: RequestHandler = async ({ url, request, getClientAddress }) => {
  const limit = rateLimit(`download:${clientKey(request, getClientAddress())}`, DOWNLOADS_PER_MINUTE);
  if (!limit.ok) {
    return errorResponse('Too many downloads. Please slow down for a moment.', 429, {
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
    return await streamMedia(request, target, {
      filename: url.searchParams.get('filename')
    });
  } catch (error) {
    if (error instanceof ProxyError) {
      return errorResponse(error.message, error.status);
    }
    console.error('[api/download] unexpected error', error);
    return errorResponse('Unexpected error while streaming that file.', 500);
  }
};

export const HEAD: RequestHandler = GET;
