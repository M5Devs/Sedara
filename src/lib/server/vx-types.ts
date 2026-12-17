export type VxRawMedia = {
  type?: string;
  url?: string;
  thumbnail_url?: string;
  altText?: string | null;
  duration_millis?: number;
  id_str?: string;
  size?: {
    width?: number;
    height?: number;
  } | null;
};

export type VxRawTweet = {
  tweetID?: string;
  tweetURL?: string;
  text?: string;
  date?: string;
  date_epoch?: number;
  lang?: string;
  possibly_sensitive?: boolean;
  user_name?: string;
  user_screen_name?: string;
  user_profile_image_url?: string;
  user_verified?: boolean;
  likes?: number;
  retweets?: number;
  replies?: number;
  replyingTo?: string | null;
  replyingToID?: string | null;
  qrt?: VxRawTweet | null;
  media_extended?: VxRawMedia[] | null;
};
