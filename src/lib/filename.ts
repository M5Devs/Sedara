const MAX_FILENAME_LENGTH = 120;
const MAX_AUTHOR_LENGTH = 40;
const MAX_TEXT_LENGTH = 60;
const ILLEGAL_FILENAME_CHARS = /[\\/:*?"<>|]+/g;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]+/g;
const TRAILING_TCO_LINK = /(?:^|\s)(?:https?:\/\/)?t\.co\/[A-Za-z0-9]+(?:\s*)$/i;

type SegmenterLike = {
  segment(input: string): Iterable<{ segment: string }>;
};

type SegmenterConstructor = new (
  locales?: string | string[],
  options?: { granularity: 'grapheme' }
) => SegmenterLike;

const segmenter = (() => {
  const Constructor = (Intl as unknown as { Segmenter?: SegmenterConstructor }).Segmenter;
  return Constructor ? new Constructor(undefined, { granularity: 'grapheme' }) : null;
})();

/** Truncates by grapheme so emoji and surrogate pairs are never split. */
export function truncateGraphemes(value: string, max: number): string {
  if (max <= 0 || !value) return '';
  const units = segmenter
    ? Array.from(segmenter.segment(value), (part) => part.segment)
    : Array.from(value);
  return units.length > max ? units.slice(0, max).join('') : value;
}

/** Removes trailing t.co media links without touching links elsewhere in the text. */
export function stripTrailingMediaLinks(text: string): string {
  let value = text.trim();
  while (TRAILING_TCO_LINK.test(value)) {
    value = value.replace(TRAILING_TCO_LINK, '').trim();
  }
  return value;
}

/** Turns tweet copy into a readable, filesystem-safe filename component. */
export function sanitizeTweetText(text: string, max = MAX_TEXT_LENGTH): string {
  const cleaned = stripTrailingMediaLinks(text)
    .replace(CONTROL_CHARS, ' ')
    .replace(ILLEGAL_FILENAME_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const truncated = truncateGraphemes(cleaned, max);
  const boundary = truncated.lastIndexOf(' ');
  const clipped =
    truncated !== cleaned && boundary >= Math.floor(max * 0.6)
      ? truncated.slice(0, boundary)
      : truncated;

  return clipped.replace(/[\s\-–—_,.;:!?]+$/u, '').trim();
}

function sanitizePart(value: string | null | undefined, max: number): string {
  const cleaned = (value ?? '')
    .replace(CONTROL_CHARS, ' ')
    .replace(ILLEGAL_FILENAME_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return truncateGraphemes(cleaned, max).trim();
}

function truncateFilename(value: string, max: number): string {
  if (!value) return '';
  const dot = value.lastIndexOf('.');
  const extension = dot > 0 ? value.slice(dot) : '';
  if (extension && extension.length <= 10) {
    const base = truncateGraphemes(value.slice(0, dot), Math.max(1, max - extension.length));
    return `${base}${extension}`;
  }
  return truncateGraphemes(value, max);
}

/** Keeps Unicode text while removing path separators, control and illegal characters. */
export function sanitizeFilename(input: string | null | undefined, fallback: string): string {
  const base = (input ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(CONTROL_CHARS, ' ')
    .replace(ILLEGAL_FILENAME_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .trim();

  return truncateFilename(cleaned, MAX_FILENAME_LENGTH) || fallback;
}

export type MediaFilenameOptions = {
  authorName: string | null | undefined;
  text: string | null | undefined;
  tweetId: string | number | null | undefined;
  extension: string;
  index?: number;
  total?: number;
};

/** Builds `Author - Tweet text.ext` with an optional numeric suffix for media groups. */
export function buildMediaFilename(options: MediaFilenameOptions): string {
  const author = sanitizePart(options.authorName, MAX_AUTHOR_LENGTH) || 'X user';
  const tweetText = sanitizeTweetText(options.text ?? '');
  const tweetId = sanitizePart(String(options.tweetId ?? ''), 24) || 'media';
  const base = tweetText ? `${author} - ${tweetText}` : `${author} - ${tweetId}`;
  const suffix = (options.total ?? 1) > 1 ? ` ${(options.index ?? 0) + 1}` : '';
  const extension =
    options.extension
      .replace(/[^A-Za-z0-9]+/g, '')
      .toLowerCase() || 'bin';

  return `${base}${suffix}.${extension}`;
}

function wellFormed(value: string): string {
  if (typeof value.toWellFormed === 'function') return value.toWellFormed();
  return value.replace(/[\uD800-\uDFFF]/g, '\uFFFD');
}

/** RFC 5987 percent-encoding for the UTF-8 filename* parameter. */
export function encodeRfc5987(value: string): string {
  return encodeURIComponent(wellFormed(value)).replace(/['()*]/g, (character) => {
    return `%${character.charCodeAt(0).toString(16).toUpperCase()}`;
  });
}

/** RFC 6266 / 5987 Content-Disposition value with an ASCII-only fallback. */
export function contentDisposition(type: 'attachment' | 'inline', filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeRfc5987(filename)}`;
}
