import type { Tweet } from '#lib/types';
import { formatTimestamp } from './download';

function escapeAlt(text: string): string {
  return text.replace(/\[/g, '\\[').replace(/\]/g, '\\]');
}

function mediaLines(tweet: Tweet): string[] {
  const lines: string[] = [];

  for (const item of tweet.media.all) {
    if (item.kind === 'photo') {
      lines.push(`![${escapeAlt(item.altText ?? 'Photo')}](${item.originalUrl})`);
      continue;
    }

    const url = item.best?.url ?? item.url;
    const label = item.kind === 'gif' ? 'GIF loop (MP4)' : 'Video';
    lines.push(`[${label}${item.best ? ` · ${item.best.label}` : ''}](${url})`);
  }

  if (tweet.quote) {
    const quote = tweet.quote;
    lines.push(
      `> Quoting @${quote.author.screenName}: ${quote.text.replace(/\n/g, '\n> ')}`
    );
  }

  return lines;
}

function tweetHeading(tweet: Tweet): string {
  const time = formatTimestamp(tweet.createdAtTimestamp);
  return `${tweet.author.name} (@${tweet.author.screenName})${time !== '—' ? ` · ${time}` : ''}`;
}

export function threadToMarkdown(tweets: Tweet[]): string {
  if (tweets.length === 0) return '';

  const first = tweets[0]!;
  const header = [
    `# Thread by ${first.author.name} (@${first.author.screenName})`,
    '',
    `${tweets.length} post${tweets.length === 1 ? '' : 's'} · [View on X](${first.url})`,
    '',
    '---'
  ];

  const body = tweets.flatMap((tweet, index) => [
    '',
    `## ${index + 1}/${tweets.length}`,
    '',
    `**${tweetHeading(tweet)}**`,
    '',
    tweet.text || '_(no text)_',
    ...mediaLines(tweet).flatMap((line) => ['', line]),
    '',
    `[Permalink](${tweet.url})`,
    ''
  ]);

  return [...header, ...body].join('\n').trimEnd() + '\n';
}

export function threadToText(tweets: Tweet[]): string {
  if (tweets.length === 0) return '';

  const first = tweets[0]!;
  const divider = '='.repeat(60);
  const lines = [
    `THREAD BY ${first.author.name.toUpperCase()} (@${first.author.screenName})`,
    `Source: ${first.url}`,
    `${tweets.length} post${tweets.length === 1 ? '' : 's'}`,
    divider
  ];

  tweets.forEach((tweet, index) => {
    lines.push('', `[${index + 1}/${tweets.length}] ${tweetHeading(tweet)}`, '', tweet.text || '(no text)');
    for (const media of mediaLines(tweet)) lines.push('', media);
    lines.push('', `Permalink: ${tweet.url}`, '-'.repeat(60));
  });

  return lines.join('\n').trimEnd() + '\n';
}
