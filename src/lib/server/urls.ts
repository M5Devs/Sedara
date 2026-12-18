/**
 * Media URL validation for the streaming proxy.
 *
 * The proxy is intentionally narrow: only official X and Bluesky media hosts
 * may be fetched. This keeps `/api/download` and `/api/media` from becoming an
 * open proxy that could be used for SSRF or bandwidth abuse.
 */
export const ALLOWED_MEDIA_HOSTS = [
  'pbs.twimg.com',
  'video.twimg.com',
  'cdn.bsky.app',
  'video.bsky.app',
  'video.cdn.bsky.app',
  'bsky.social'
] as const;

export const ALLOWED_MEDIA_HOST_SUFFIXES = ['.host.bsky.network'] as const;

const allowedHosts = new Set<string>(ALLOWED_MEDIA_HOSTS);
const MAX_URL_LENGTH = 2048;
const MAX_FILENAME_LENGTH = 120;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'application/x-mpegURL': 'm3u8'
};

export function extensionForContentType(contentType: string | null | undefined): string {
  if (!contentType) return 'bin';
  return EXTENSIONS[contentType.split(';')[0]!.trim().toLowerCase()] ?? 'bin';
}

export function isAllowedMediaHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (allowedHosts.has(host)) return true;
  return ALLOWED_MEDIA_HOST_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length
  );
}

export class MediaUrlError extends Error {
  readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = 'MediaUrlError';
  }
}

/** Validates a user-supplied media URL and returns the parsed `URL`. */
export function assertAllowedMediaUrl(raw: string | null): URL {
  if (!raw) {
    throw new MediaUrlError('Missing "url" query parameter.');
  }
  if (raw.length > MAX_URL_LENGTH) {
    throw new MediaUrlError('The media URL is too long.');
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new MediaUrlError('The media URL is not valid.');
  }

  if (url.protocol !== 'https:') {
    throw new MediaUrlError('Only https URLs are allowed.');
  }
  if (url.username || url.password) {
    throw new MediaUrlError('URLs containing credentials are not allowed.');
  }
  if (url.port && url.port !== '443') {
    throw new MediaUrlError('Non-standard ports are not allowed.');
  }
  if (url.hostname.endsWith('.')) {
    throw new MediaUrlError('Hostnames with a trailing dot are not allowed.');
  }
  if (url.hostname.split('.').some((label) => label.length === 0)) {
    throw new MediaUrlError('Malformed hostnames are not allowed.');
  }
  if (!isAllowedMediaHost(url.hostname)) {
    throw new MediaUrlError('That host is not an official X or Bluesky media host.');
  }

  return url;
}

/** Builds a safe fallback filename from the upstream URL path. */
export function filenameFromUrl(url: URL, fallbackExtension: string): string {
  const segment = url.pathname.split('/').filter(Boolean).pop() ?? '';
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // keep the raw segment when it is not valid percent-encoding
  }

  const cleaned = decoded.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+/, '');
  if (cleaned && /\.[A-Za-z0-9]{2,5}$/.test(cleaned)) {
    return cleaned.slice(0, MAX_FILENAME_LENGTH);
  }
  if (cleaned) {
    return `${cleaned.slice(0, MAX_FILENAME_LENGTH)}.${fallbackExtension}`;
  }
  return `sedara-media.${fallbackExtension}`;
}
