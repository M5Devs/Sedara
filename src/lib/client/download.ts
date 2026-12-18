import { normalizeAvatarUrl } from './avatar';

/** Builds the attachment URL for the streaming proxy. */
export function downloadHref(mediaUrl: string, filename?: string): string {
  const params = new URLSearchParams({ url: mediaUrl });
  if (filename) params.set('filename', filename);
  return `/api/download?${params.toString()}`;
}

/** Builds the inline URL used by previews, <video> and canvas rendering. */
export function inlineMediaSrc(mediaUrl: string | null | undefined): string {
  if (!mediaUrl) return '';
  return `/api/media?url=${encodeURIComponent(mediaUrl)}`;
}

const PROXYABLE_MEDIA_HOSTS = new Set([
  'pbs.twimg.com',
  'video.twimg.com',
  'cdn.bsky.app',
  'video.bsky.app',
  'video.cdn.bsky.app',
  'bsky.social'
]);

/**
 * Affiliate badges use the attachment proxy because it is the most reliable path
 * for pbs.twimg.com images inside html-to-image exports. Non-proxyable URLs keep
 * their original source.
 */
export function affiliateMediaSrc(mediaUrl: string | null | undefined): string {
  const normalized = normalizeAvatarUrl(mediaUrl);
  if (!normalized) return '';
  return isProxyableMediaUrl(normalized)
    ? `/api/download?url=${encodeURIComponent(normalized)}`
    : normalized;
}

/** Proxies allowlisted X card thumbnails; other hosts load directly. */
export function cardMediaSrc(mediaUrl: string | null | undefined): string {
  if (!mediaUrl) return '';
  return isProxyableMediaUrl(mediaUrl)
    ? `/api/download?url=${encodeURIComponent(mediaUrl)}`
    : mediaUrl;
}

/** True when a URL may be routed through Sedara's host-allowlisted media proxy. */
export function isProxyableMediaUrl(mediaUrl: string | null | undefined): boolean {
  if (!mediaUrl) return false;
  try {
    const url = new URL(mediaUrl);
    return (
      url.protocol === 'https:' &&
      (PROXYABLE_MEDIA_HOSTS.has(url.hostname) || url.hostname.endsWith('.host.bsky.network'))
    );
  } catch {
    return false;
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';

  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** exponent;

  return `${value >= 10 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';

  return new Intl.NumberFormat('en', {
    notation: value >= 1000 ? 'compact' : 'standard',
    maximumFractionDigits: 1
  }).format(value);
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '—';

  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;

  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export function formatBitrate(bitrate: number): string {
  if (!bitrate) return 'source';
  return `${(bitrate / 1_000_000).toFixed(1)} Mbps`;
}

export function formatTimestamp(seconds: number | null | undefined): string {
  if (!seconds) return '—';

  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC'
  }).format(new Date(seconds * 1000));
}

export function extensionFromUrl(raw: string, fallback: string): string {
  try {
    const match = new URL(raw).pathname.match(/\.([A-Za-z0-9]{2,5})$/);
    return match ? match[1]!.toLowerCase() : fallback;
  } catch {
    return fallback;
  }
}

/** Joins readable parts into a filesystem-safe name. */
export function buildFilename(
  parts: Array<string | number | null | undefined>,
  extension: string
): string {
  const base =
    parts
      .filter((part) => part !== null && part !== undefined && `${part}`.length > 0)
      .join('-')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[.-]+/, '')
      .slice(0, 100) || 'sedara';

  return `${base}.${extension.replace(/^\./, '')}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('Clipboard write timed out')), 1500);
        })
      ]);
      return;
    } catch {
      // Permissions can be denied or the write can stall; fall back to execCommand.
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  const copied = document.execCommand('copy');
  textarea.remove();

  if (!copied) throw new Error('Copy failed');
}
