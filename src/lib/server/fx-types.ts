/** Shapes returned by https://api.fxtwitter.com — only the fields we read. */
export type FxRawWebsite = { url?: string; display_url?: string } | null;

export type FxRawFacet = {
  type?: string;
  indices?: [number, number];
  original?: string;
  replacement?: string;
  display?: string;
};

export type FxRawCardImage = {
  url?: string;
  width?: number;
  height?: number;
} | null;

export type FxRawCard = {
  url?: string;
  title?: string;
  domain?: string;
  image?: FxRawCardImage;
} | null;

export type FxRawAffiliation = {
  url?: string;
  badge_url?: string;
  icon?: string;
  description?: string;
  label?: string;
};

export type FxRawAuthor = {
  id?: string;
  screen_name?: string;
  name?: string;
  url?: string;
  avatar_url?: string;
  banner_url?: string;
  description?: string;
  location?: string;
  joined?: string;
  followers?: number;
  following?: number;
  likes?: number;
  tweets?: number;
  statuses?: number;
  media_count?: number;
  website?: FxRawWebsite;
  verification?: { verified?: boolean; type?: string | null } | null;
  affiliation?: FxRawAffiliation | null;
  affiliate?: FxRawAffiliation | null;
  highlighted_label?: FxRawAffiliation | null;
  badge_url?: string | null;
  affiliate_badge_url?: string | null;
  affiliate_label?: string | null;
  affiliation_label?: string | null;
  affiliation_url?: string | null;
  profile_image_shape?: string | null;
  avatar_shape?: string | null;
  square_avatar?: boolean | null;
  is_square_avatar?: boolean | null;
  protected?: boolean;
};

export type FxRawVariant = {
  url?: string;
  bitrate?: number;
  content_type?: string;
  container?: string;
};

export type FxRawMedia = {
  id?: string;
  type?: string;
  url?: string;
  thumbnail_url?: string;
  width?: number;
  height?: number;
  duration?: number;
  format?: string;
  altText?: string;
  variants?: FxRawVariant[];
};

export type FxRawTweet = {
  id?: string;
  url?: string;
  text?: string;
  raw_text?: {
    text?: string;
    display_text_range?: [number, number];
    facets?: FxRawFacet[];
  };
  created_at?: string;
  created_timestamp?: number;
  lang?: string;
  source?: string;
  possibly_sensitive?: boolean;
  replying_to?: string | null;
  replying_to_status?: string | null;
  author?: FxRawAuthor;
  replies?: number;
  retweets?: number;
  likes?: number;
  quotes?: number;
  bookmarks?: number;
  views?: number | null;
  media?: {
    all?: FxRawMedia[];
    videos?: FxRawMedia[];
    photos?: FxRawMedia[];
    external?: FxRawCard | FxRawCard[];
  } | null;
  card?: FxRawCard;
  quote?: FxRawTweet | null;
};

export type FxResponse = {
  code?: number;
  message?: string;
  tweet?: FxRawTweet;
  user?: FxRawAuthor;
};
