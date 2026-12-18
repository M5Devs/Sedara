export type VerificationType = 'blue' | 'gold' | 'gray';

export type Platform = 'x' | 'bluesky';

export type AuthorAffiliation = {
  url: string | null;
  badgeUrl: string | null;
  description: string | null;
};

export type TweetAuthor = {
  id: string;
  name: string;
  screenName: string;
  url: string;
  avatarUrl: string;
  bannerUrl: string | null;
  description: string;
  location: string;
  website: { url: string; displayUrl: string } | null;
  joined: string | null;
  followers: number | null;
  following: number | null;
  likes: number | null;
  tweets: number | null;
  mediaCount: number | null;
  verified: boolean;
  verification: VerificationType | null;
  affiliation: AuthorAffiliation | null;
  squareAvatar: boolean;
  protected: boolean;
};

export type TweetStats = {
  replies: number | null;
  retweets: number | null;
  likes: number | null;
  quotes: number | null;
  bookmarks: number | null;
  views: number | null;
};

export type MediaPhoto = {
  kind: 'photo';
  url: string;
  originalUrl: string;
  width: number | null;
  height: number | null;
  altText: string | null;
  extension?: string;
};

export type MediaVariant = {
  url: string;
  bitrate: number;
  container: 'mp4' | 'other';
  resolution: { width: number; height: number } | null;
  label: string;
  sizeBytes: number | null;
  sizeEstimated: boolean;
};

export type MediaVideo = {
  kind: 'video' | 'gif';
  id: string;
  type: string;
  url: string;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  format: string | null;
  variants: MediaVariant[];
  best: MediaVariant | null;
};

export type TweetMedia = {
  photos: MediaPhoto[];
  videos: MediaVideo[];
  gifs: MediaVideo[];
  all: Array<MediaPhoto | MediaVideo>;
};

export type TweetLinkCard = {
  url: string;
  title: string;
  domain: string;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
};

export type Tweet = {
  platform: Platform;
  id: string;
  uri: string | null;
  url: string;
  text: string;
  createdAt: string | null;
  createdAtTimestamp: number | null;
  lang: string | null;
  source: string | null;
  possiblySensitive: boolean;
  replyToId: string | null;
  replyToHandle: string | null;
  author: TweetAuthor;
  stats: TweetStats;
  media: TweetMedia;
  linkCard: TweetLinkCard | null;
  quote: Tweet | null;
};

export type Thread = {
  tweets: Tweet[];
  truncated: boolean;
  incomplete: boolean;
};

export type Profile = {
  platform: Platform;
  user: TweetAuthor;
  avatar: { thumbnail: string; full: string };
  banner: { full: string } | null;
};

export type AffiliateDirectoryEntry = {
  id?: string;
  handle: string;
  organization: string;
  badgeUrl: string;
  profileUrl: string;
  verified: boolean;
  tags: string[];
};

export type AffiliateDirectory = {
  version: number;
  updated: string;
  affiliates: AffiliateDirectoryEntry[];
};

export type BskyMediaPage = {
  profile: Profile;
  posts: Tweet[];
  cursor: string | null;
};

export type ApiError = { error: string };

export type ApiResult<T> = T | ApiError;

export function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'error' in value;
}
