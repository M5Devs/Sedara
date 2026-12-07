export type TweetTextToken = {
  type: 'text' | 'url' | 'hashtag' | 'mention';
  value: string;
};

// URLs first so their path fragments are not mistaken for hashtags or mentions.
const TOKEN_PATTERN =
  /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)|(@[A-Za-z0-9_]{1,15})|(#[\p{L}\p{N}_]+)/gu;
const TRAILING_PUNCTUATION = /[.,!?;:)\]]+$/;

export function tokenizeTweetText(text: string): TweetTextToken[] {
  const tokens: TweetTextToken[] = [];
  let cursor = 0;

  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      tokens.push({ type: 'text', value: text.slice(cursor, index) });
    }

    const type = match[1] ? 'url' : match[2] ? 'mention' : 'hashtag';
    let value = match[0];
    let trailing = '';

    if (type === 'url') {
      const punctuation = value.match(TRAILING_PUNCTUATION)?.[0] ?? '';
      trailing = punctuation;
      value = value.slice(0, value.length - punctuation.length);
    }

    tokens.push({ type, value });
    if (trailing) tokens.push({ type: 'text', value: trailing });

    cursor = index + match[0].length;
  }

  if (cursor < text.length) {
    tokens.push({ type: 'text', value: text.slice(cursor) });
  }

  return tokens;
}
