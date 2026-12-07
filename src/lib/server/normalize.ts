import type {
  AuthorAffiliation,
  Profile,
  Tweet,
  TweetAuthor,
  VerificationType
} from '#lib/types';
import type { FxRawAuthor, FxRawTweet } from './fx-types';
import { buildMedia, toFullBannerUrl, toFullSizeAvatarUrl } from './media';

/**
 * Prefers `display_text_range` so trailing media t.co links (and note-tweet
 * truncation artefacts) do not leak into the rendered card.
 */
export function cleanTweetText(raw: FxRawTweet): string {
  const text = raw.raw_text?.text ?? raw.text ?? '';
  const range = raw.raw_text?.display_text_range;

  if (range && range.length === 2 && range[1] > range[0]) {
    return text.slice(range[0], range[1]).trim();
  }

  return text.trim();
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
    id: raw.id ?? '',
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
    quote: raw.quote ? normalizeTweet(raw.quote) : null
  };
}

export function normalizeProfile(raw: FxRawAuthor): Profile {
  const user = normalizeAuthor(raw);
  const banner = toFullBannerUrl(raw.banner_url);

  return {
    user,
    avatar: {
      thumbnail: raw.avatar_url ?? '',
      full: toFullSizeAvatarUrl(raw.avatar_url)
    },
    banner: banner ? { full: banner } : null
  };
}
