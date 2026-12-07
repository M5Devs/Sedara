export type IconName =
  | 'photo'
  | 'video'
  | 'gif'
  | 'user'
  | 'image'
  | 'text'
  | 'id'
  | 'cloud'
  | 'sparkles'
  | 'download'
  | 'arrow'
  | 'check'
  | 'copy'
  | 'close'
  | 'menu'
  | 'shield'
  | 'zap'
  | 'lock'
  | 'external'
  | 'play'
  | 'layers'
  | 'thread'
  | 'link'
  | 'badge'
  | 'github';

export type ToolGroup = 'media' | 'content' | 'privacy' | 'optional';

export type Tool = {
  slug: string;
  href: string;
  title: string;
  short: string;
  description: string;
  icon: IconName;
  group: ToolGroup;
  badge?: string;
  clientOnly?: boolean;
};

export const GROUP_LABELS: Record<ToolGroup, string> = {
  media: 'Media',
  content: 'Content & Threads',
  privacy: 'Privacy & Utils',
  optional: 'Optional'
};

export const tools: Tool[] = [
  {
    slug: 'photo',
    href: '/photo',
    title: 'Photo Downloader',
    short: 'Photos in original resolution',
    description:
      'Pull every photo from a tweet and force ?name=orig so you get the untouched, original-resolution file.',
    icon: 'photo',
    group: 'media'
  },
  {
    slug: 'batch',
    href: '/batch',
    title: 'Batch Downloader',
    short: 'Up to 10 tweets at once',
    description:
      'Paste up to 10 tweet URLs, preview their media, and download files individually or as one client-side ZIP.',
    icon: 'layers',
    group: 'media'
  },
  {
    slug: 'video',
    href: '/video',
    title: 'Video Downloader',
    short: 'Every MP4 quality variant',
    description:
      'List all MP4 variants from a tweet, sorted by bitrate with parsed resolutions, and stream the one you want.',
    icon: 'video',
    group: 'media'
  },
  {
    slug: 'gif',
    href: '/gif',
    title: 'GIF Downloader',
    short: 'MP4 loop or true .gif',
    description:
      'Grab the MP4 loop X uses for GIFs, or convert it to a real .gif in your browser with gifenc.',
    icon: 'gif',
    group: 'media'
  },
  {
    slug: 'profile',
    href: '/profile',
    title: 'Avatar & Banner',
    short: 'Full-HD profile images',
    description:
      'Strip _normal and size suffixes to get the full-size avatar, plus the 1500x500 profile banner.',
    icon: 'user',
    group: 'media'
  },
  {
    slug: 'tweet-to-image',
    href: '/tweet-to-image',
    title: 'Tweet to Image',
    short: 'Screenshot-style tweet cards',
    description:
      'Render a tweet as a crisp PNG with light, dark or dim themes and gradient backdrops. Runs entirely in your browser.',
    icon: 'image',
    group: 'content',
    clientOnly: true
  },
  {
    slug: 'affiliates',
    href: '/affiliates',
    title: 'Affiliate Directory',
    short: 'Community badge directory',
    description:
      'Browse curated X affiliate badges, search by handle or organization, and submit new entries through a pre-filled GitHub issue.',
    icon: 'badge',
    group: 'content'
  },
  {
    slug: 'fonts',
    href: '/fonts',
    title: 'Font Generator',
    short: '50 Unicode text styles',
    description:
      'Map plain text to 50 deduplicated Unicode alphabets — bold, script, fraktur, boxed, effects and decorative wrappers — with category filters and one-click copy.',
    icon: 'text',
    group: 'content',
    clientOnly: true
  },
  {
    slug: 'counter',
    href: '/counter',
    title: 'Character Counter',
    short: 'X-weighted counting',
    description:
      'Count the way X counts: every URL is 23 characters, CJK and emoji weigh double, with 280 and 25,000 limits.',
    icon: 'sparkles',
    group: 'content',
    clientOnly: true
  },
  {
    slug: 'id',
    href: '/id',
    title: 'ID Finder',
    short: 'User and tweet IDs',
    description:
      'Extract numeric tweet and user IDs, account metadata and the creation time encoded in any snowflake ID.',
    icon: 'id',
    group: 'privacy'
  },
  {
    slug: 'thread',
    href: '/thread',
    title: 'Thread Unroller',
    short: 'Reader view + exports',
    description:
      'Paste the last tweet in a thread, walk backwards through the reply chain, and export a clean reader as Markdown, text, or PDF.',
    icon: 'thread',
    group: 'content'
  },
  {
    slug: 'clean',
    href: '/clean',
    title: 'Link Cleaner',
    short: 'Strip tracking, fix embeds',
    description:
      'Remove ?t=, ?s=, and every other tracking query, then copy clean x.com, fxtwitter.com, fixupx.com, or vxtwitter.com links.',
    icon: 'link',
    group: 'content',
    clientOnly: true
  },
  {
    slug: 'strip-exif',
    href: '/strip-exif',
    title: 'Metadata Stripper',
    short: 'Remove EXIF and GPS',
    description:
      'Redraw JPEG, PNG, or WebP files through a canvas to strip EXIF, GPS, camera, and XMP metadata before you share them.',
    icon: 'shield',
    group: 'privacy',
    clientOnly: true
  },
  {
    slug: 'save',
    href: '/save',
    title: 'Save to Drive',
    short: 'Optional Google Drive upload',
    description:
      'Send a downloaded file straight to Google Drive with the drive.file scope. Disabled until a client ID is configured.',
    icon: 'cloud',
    group: 'optional',
    badge: 'Optional'
  }
];

export function getTool(slug: string): Tool {
  const tool = tools.find((entry) => entry.slug === slug);
  if (!tool) throw new Error(`Unknown tool: ${slug}`);
  return tool;
}
