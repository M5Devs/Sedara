export type BskyAspectRatio = {
  width?: number;
  height?: number;
};

export type BskyProfile = {
  did?: string;
  handle?: string;
  displayName?: string;
  description?: string;
  avatar?: string;
  banner?: string;
  createdAt?: string;
  followersCount?: number;
  followsCount?: number;
  postsCount?: number;
  labels?: Array<{ val?: string }>;
  verification?: {
    verifiedStatus?: string;
  };
};

export type BskyBlobRef = {
  $type?: string;
  ref?: { $link?: string };
  mimeType?: string;
  size?: number;
};

export type BskyEmbedImage = {
  thumb?: string;
  fullsize?: string;
  alt?: string;
  aspectRatio?: BskyAspectRatio;
};

export type BskyEmbedVideoView = {
  $type?: string;
  cid?: string;
  playlist?: string;
  thumbnail?: string;
  alt?: string;
  aspectRatio?: BskyAspectRatio;
};

export type BskyEmbedExternalView = {
  $type?: string;
  external?: {
    uri?: string;
    title?: string;
    description?: string;
    thumb?: string;
  };
};

export type BskyEmbedRecordView = {
  $type?: string;
  record?: BskyViewRecord | { $type?: string; uri?: string; cid?: string };
};

export type BskyEmbedRecordWithMediaView = {
  $type?: string;
  media?: BskyEmbedView;
  record?: BskyEmbedRecordView;
};

export type BskyEmbedView =
  | {
      $type?: 'app.bsky.embed.images#view';
      images?: BskyEmbedImage[];
    }
  | BskyEmbedVideoView
  | BskyEmbedExternalView
  | BskyEmbedRecordView
  | BskyEmbedRecordWithMediaView;

export type BskyPostRecord = {
  $type?: string;
  text?: string;
  createdAt?: string;
  langs?: string[];
  reply?: {
    parent?: { uri?: string; cid?: string };
    root?: { uri?: string; cid?: string };
  };
  embed?: {
    $type?: string;
    video?: BskyBlobRef;
    media?: {
      $type?: string;
      video?: BskyBlobRef;
    };
  };
  facets?: unknown[];
};

export type BskyPostView = {
  uri: string;
  cid?: string;
  author: BskyProfile;
  record: BskyPostRecord;
  embed?: BskyEmbedView;
  replyCount?: number;
  repostCount?: number;
  likeCount?: number;
  quoteCount?: number;
  bookmarkCount?: number;
  labels?: Array<{ val?: string }>;
};

export type BskyViewRecord = {
  $type?: string;
  uri: string;
  cid?: string;
  author: BskyProfile;
  value: BskyPostRecord;
  embeds?: BskyEmbedView[];
  replyCount?: number;
  repostCount?: number;
  likeCount?: number;
  quoteCount?: number;
  bookmarkCount?: number;
  labels?: Array<{ val?: string }>;
};

export type BskyThreadView = {
  $type?: string;
  post?: BskyPostView;
  parent?: BskyThreadView;
  replies?: BskyThreadView[];
};

export type BskyPostThreadResponse = {
  thread: BskyThreadView;
};

export type BskyFeedItem = {
  post: BskyPostView;
  reason?: { $type?: string };
};

export type BskyAuthorFeedResponse = {
  feed: BskyFeedItem[];
  cursor?: string;
};

export type BskyProfileResponse = BskyProfile;
