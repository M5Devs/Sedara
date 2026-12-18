import { contentDisposition, sanitizeFilename } from '#lib/filename';
import { extensionForContentType, filenameFromUrl, isAllowedMediaHost } from './urls';

const FETCH_TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 2;
const USER_AGENT = 'Sedara/0.1 (open-source, AGPL-3.0)';

export class ProxyError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'ProxyError';
    this.status = status;
  }
}

type StreamOptions = {
  inline?: boolean;
  filename?: string | null;
};

function isBlueskyStorageRedirect(from: URL, to: URL): boolean {
  const fromBluesky =
    from.hostname === 'bsky.social' || from.hostname.endsWith('.host.bsky.network');
  return (
    fromBluesky &&
    to.hostname.endsWith('.r2.cloudflarestorage.com') &&
    to.pathname.startsWith('/blocks/')
  );
}

function isSafeRedirect(from: URL, to: URL): boolean {
  if (to.protocol !== 'https:') return false;
  if (to.username || to.password) return false;
  if (to.port && to.port !== '443') return false;
  if (to.hostname.endsWith('.')) return false;
  if (to.hostname.split('.').some((label) => label.length === 0)) return false;
  return isAllowedMediaHost(to.hostname) || isBlueskyStorageRedirect(from, to);
}

/**
 * Streams an upstream media response without buffering it.
 *
 * `upstream.body` is passed straight to the client as a `ReadableStream`, so
 * large videos never sit in memory. Range requests are forwarded so previews
 * can seek, and redirects are refused to prevent allowlist bypasses.
 */
export async function streamMedia(
  request: Request,
  target: URL,
  options: StreamOptions = {}
): Promise<Response> {
  const isHead = request.method === 'HEAD';
  const upstreamHeaders = new Headers({
    accept: '*/*',
    'accept-encoding': 'identity',
    'user-agent': USER_AGENT,
    referer: 'https://x.com/'
  });

  const range = request.headers.get('range');
  if (range) upstreamHeaders.set('range', range);

  let upstream: Response | null = null;
  let current = target;

  for (let attempt = 0; attempt <= MAX_REDIRECTS; attempt += 1) {
    try {
      upstream = await fetch(current, {
        method: isHead ? 'HEAD' : 'GET',
        headers: upstreamHeaders,
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
      });
    } catch (error) {
      if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
        throw new ProxyError('The media server took too long to respond.', 504);
      }
      throw new ProxyError('Could not reach the media server.', 502);
    }

    if (upstream.status < 300 || upstream.status >= 400) break;

    const location = upstream.headers.get('location');
    if (!location) {
      throw new ProxyError('The media server redirected without a destination.', 502);
    }

    let next: URL;
    try {
      next = new URL(location, current);
    } catch {
      throw new ProxyError('The media server redirected to an invalid URL.', 502);
    }

    if (!isSafeRedirect(current, next)) {
      throw new ProxyError('The media server redirected to a host that is not allowed.', 502);
    }

    current = next;
    upstream = null;
  }

  if (!upstream) {
    throw new ProxyError('The media server redirected too many times.', 502);
  }
  if (upstream.status === 404 || upstream.status === 403 || upstream.status === 410) {
    throw new ProxyError(`That media is no longer available (HTTP ${upstream.status}).`, 404);
  }
  if (!upstream.ok && upstream.status !== 206) {
    throw new ProxyError(`The media server responded with HTTP ${upstream.status}.`, 502);
  }
  if (!isHead && !upstream.body) {
    throw new ProxyError('The media server returned an empty body.', 502);
  }

  const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream';
  const fallbackName = filenameFromUrl(target, extensionForContentType(contentType));
  const filename = sanitizeFilename(options.filename ?? null, fallbackName);

  const headers = new Headers({
    'content-type': contentType,
    'content-disposition': contentDisposition(options.inline ? 'inline' : 'attachment', filename),
    'cache-control': 'public, max-age=3600, stale-while-revalidate=86400',
    'x-content-type-options': 'nosniff',
    // Media responses must never be interpreted as a document.
    'content-security-policy': "default-src 'none'; sandbox",
    'referrer-policy': 'no-referrer'
  });

  for (const header of ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
    const value = upstream.headers.get(header);
    if (value) headers.set(header, value);
  }

  return new Response(isHead ? null : upstream.body, {
    status: upstream.status === 206 ? 206 : 200,
    headers
  });
}
