import type {
  AuthorAffiliation,
  Profile,
  Tweet,
  TweetAuthor,
  TweetLinkCard,
  VerificationType
} from '#lib/types';
import type { FxRawAuthor, FxRawCard, FxRawFacet, FxRawTweet } from './fx-types';
import { buildMedia, toFullBannerUrl, toFullSizeAvatarUrl } from './media';

function applyFacets(
  text: string,
  facets: FxRawFacet[],
  start: number,
  end: number
): string {
  const replacements = facets
    .filter(
      (facet) =>
        Array.isArray(facet.indices) &&
        facet.indices.length === 2 &&
        facet.indices[1] > start &&
        facet.indices[0] < end
    )
    .map((facet) => ({
      start: facet.indices![0],
      end: facet.indices![1],
      value: firstString(facet.display, facet.replacement, facet.original) ?? ''
    }))
    .sort((a, b) => a.start - b.start);

  if (replacements.length === 0) return text.slice(start, end);

  let cursor = start;
  let output = '';

  for (const replacement of replacements) {
    const from = Math.max(cursor, replacement.start);
    const to = Math.min(end, replacement.end);
    if (from >= to) continue;

    if (from > cursor) output += text.slice(cursor, from);
    output += replacement.value;
    cursor = to;
  }

  return output + text.slice(cursor, end);
}

/**
 * Prefers `display_text_range` so trailing media t.co links (and note-tweet
 * truncation artefacts) do not leak into the rendered card. When FxTwitter
 * supplies facets, t.co links are replaced with their readable display URL.
 */
export function cleanTweetText(raw: FxRawTweet): string {
  const rawText = raw.raw_text;
  const text = rawText?.text ?? raw.text ?? '';
  const range = rawText?.display_text_range;
  const start = range && range.length === 2 && range[1] > range[0] ? range[0] : 0;
  const end = range && range.length === 2 && range[1] > range[0] ? range[1] : text.length;
  const facets = rawText?.facets ?? [];

  if (facets.length > 0) {
    return applyFacets(text, facets, start, end).trim();
  }

  return (raw.text ?? text.slice(start, end)).trim();
}

export function normalizeVerificationType(
  type: string | null | undefined
): VerificationType | null {
  const value = type?.trim().toLowerCase();
  if (!value) return null;

  if (['business', 'organization', 'organisation', 'company', 'gold'].includes(value)) {
    return 'gold';
  }
  if (['government', 'official', 'gray', 'grey'].includes(value)) {
    return 'gray';
  }
  return 'blue';
}

function firstString(...values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function normalizeLinkCard(raw: FxRawTweet): TweetLinkCard | null {
  const external = raw.media?.external;
  const card: FxRawCard = raw.card ?? (Array.isArray(external) ? external[0] : external) ?? null;
  if (!card) return null;

  const url = safeHttpUrl(card.url);
  if (!url) return null;

  const title = firstString(card.title, card.domain, url);
  if (!title) return null;

  let domain = firstString(card.domain);
  if (!domain) {
    try {
      domain = new URL(url).hostname;
    } catch {
      domain = null;
    }
  }

  return {
    url,
    title,
    domain: domain ?? 'link',
    imageUrl: safeHttpUrl(card.image?.url),
    imageWidth: card.image?.width ?? null,
    imageHeight: card.image?.height ?? null
  };
}

export function normalizeAffiliation(raw: FxRawAuthor | undefined): AuthorAffiliation | null {
  const affiliation = raw?.affiliation ?? raw?.affiliate ?? raw?.highlighted_label ?? null;
  const badgeUrl = firstString(
    affiliation?.badge_url,
    affiliation?.icon,
    raw?.badge_url,
    raw?.affiliate_badge_url
  );
  const description = firstString(
    affiliation?.description,
    affiliation?.label,
    raw?.affiliate_label,
    raw?.affiliation_label
  );
  const url = firstString(affiliation?.url, raw?.affiliation_url);

  if (!badgeUrl && !description) return null;
  return { url, badgeUrl, description };
}

function isSquareAvatar(
  raw: FxRawAuthor | undefined,
  verification: VerificationType | null
): boolean {
  if (verification === 'gold') return true;

  const shape = firstString(raw?.profile_image_shape, raw?.avatar_shape)?.toLowerCase();
  if (shape === 'square' || shape === 'rounded_square' || shape === 'rounded-square') {
    return true;
  }

  return Boolean(raw?.square_avatar || raw?.is_square_avatar);
}

export function normalizeAuthor(raw: FxRawAuthor | undefined): TweetAuthor {
  const screenName = raw?.screen_name ?? '';
  const verification = raw?.verification?.verified
    ? (normalizeVerificationType(raw.verification.type) ?? 'blue')
    : null;

  return {
    id: raw?.id ?? '',
    name: raw?.name || screenName || 'Unknown',
    screenName,
    url: raw?.url ?? (screenName ? `https://x.com/${screenName}` : 'https://x.com'),
    avatarUrl: raw?.avatar_url ?? '',
    bannerUrl: raw?.banner_url ?? null,
    description: raw?.description ?? '',
    location: raw?.location ?? '',
    website: raw?.website?.url
      ? { url: raw.website.url, displayUrl: raw.website.display_url ?? raw.website.url }
      : null,
    joined: raw?.joined ?? null,
    followers: raw?.followers ?? null,
    following: raw?.following ?? null,
    likes: raw?.likes ?? null,
    tweets: raw?.tweets ?? raw?.statuses ?? null,
    mediaCount: raw?.media_count ?? null,
    verified: verification !== null,
    verification,
    affiliation: normalizeAffiliation(raw),
    squareAvatar: isSquareAvatar(raw, verification),
    protected: Boolean(raw?.protected)
  };
}

export function normalizeTweet(raw: FxRawTweet): Tweet {
  return {
    platform: 'x',
    id: raw.id ?? '',
    uri: null,
    url: raw.url ?? '',
    text: cleanTweetText(raw),
    createdAt: raw.created_at ?? null,
    createdAtTimestamp: raw.created_timestamp ?? null,
    lang: raw.lang ?? null,
    source: raw.source ?? null,
    possiblySensitive: Boolean(raw.possibly_sensitive),
    replyToId: raw.replying_to_status ?? null,
    replyToHandle: raw.replying_to ?? null,
    author: normalizeAuthor(raw.author),
    stats: {
      replies: raw.replies ?? null,
      retweets: raw.retweets ?? null,
      likes: raw.likes ?? null,
      quotes: raw.quotes ?? null,
      bookmarks: raw.bookmarks ?? null,
      views: raw.views ?? null
    },
    media: buildMedia(raw.media),
    linkCard: normalizeLinkCard(raw),
    quote: raw.quote ? normalizeTweet(raw.quote) : null
  };
}

export function normalizeProfile(raw: FxRawAuthor): Profile {
  const user = normalizeAuthor(raw);
  const banner = toFullBannerUrl(raw.banner_url);

  return {
    platform: 'x',
    user,
    avatar: {
      thumbnail: raw.avatar_url ?? '',
      full: toFullSizeAvatarUrl(raw.avatar_url)
    },
    banner: banner ? { full: banner } : null
  };
}
