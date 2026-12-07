/**
 * Media URL validation for the streaming proxy.
 *
 * The proxy is intentionally narrow: only the two hostnames that serve X media
 * may be fetched. This keeps `/api/download` and `/api/media` from becoming an
 * open proxy that could be used for SSRF or bandwidth abuse.
 */
export const ALLOWED_MEDIA_HOSTS = ['pbs.twimg.com', 'video.twimg.com'] as const;

const allowedHosts = new Set<string>(ALLOWED_MEDIA_HOSTS);
const MAX_URL_LENGTH = 2048;
const MAX_FILENAME_LENGTH = 120;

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
  if (!allowedHosts.has(url.hostname)) {
    throw new MediaUrlError(
      `Host "${url.hostname}" is not allowed. Only ${ALLOWED_MEDIA_HOSTS.join(' and ')} can be proxied.`
    );
  }

  return url;
}

/** Removes path separators, control characters and leading dots from a filename. */
export function sanitizeFilename(input: string | null, fallback: string): string {
  const base = (input ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+/, '')
    .slice(0, MAX_FILENAME_LENGTH);

  return cleaned || fallback;
}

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

/** RFC 6266 / 5987 Content-Disposition value with an ASCII fallback. */
export function contentDisposition(type: 'attachment' | 'inline', filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
