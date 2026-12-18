/**
 * Character counting that follows X's weighted rules:
 * - every URL counts as 23 characters
 * - characters in the Latin ranges weigh 1
 * - CJK, emoji and everything else weigh 2
 * - a full emoji sequence (ZWJ, skin tone, flag, keycap) counts as 2
 */
export const COUNT_LIMITS = [280, 300, 25_000] as const;
export type CountLimit = (typeof COUNT_LIMITS)[number];

const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}>'"”’]+$/;
const EXTENDED_PICTOGRAPHIC = /\p{Extended_Pictographic}/u;
const KEYCAP_BASE = /^[0-9#*]$/;

function isRegionalIndicator(code: number): boolean {
  return code >= 0x1f1e6 && code <= 0x1f1ff;
}

function isEmojiStart(character: string): boolean {
  const code = character.codePointAt(0);
  if (code === undefined) return false;
  if (isRegionalIndicator(code)) return true;
  return EXTENDED_PICTOGRAPHIC.test(character);
}

function isKeycapStart(codePoints: string[], index: number): boolean {
  return (
    KEYCAP_BASE.test(codePoints[index] ?? '') &&
    codePoints[index + 1] === '\uFE0F' &&
    codePoints[index + 2] === '\u20E3'
  );
}

function consumeModifiers(codePoints: string[], index: number): number {
  let cursor = index;

  while (cursor + 1 < codePoints.length) {
    const next = codePoints[cursor + 1]!.codePointAt(0) ?? 0;
    const isVariation = next === 0xfe0f || next === 0xfe0e;
    const isSkinTone = next >= 0x1f3fb && next <= 0x1f3ff;

    if (!isVariation && !isSkinTone) break;
    cursor += 1;
  }

  return cursor;
}

function consumeEmoji(codePoints: string[], start: number): number {
  const first = codePoints[start] ?? '';
  const firstCode = first.codePointAt(0) ?? 0;

  if (isRegionalIndicator(firstCode)) {
    const second = codePoints[start + 1]?.codePointAt(0) ?? 0;
    return isRegionalIndicator(second) ? start + 1 : start;
  }

  if (isKeycapStart(codePoints, start)) {
    return start + 2;
  }

  let cursor = consumeModifiers(codePoints, start);

  while (codePoints[cursor + 1] === '\u200D') {
    const joined = codePoints[cursor + 2];
    if (!joined || !isEmojiStart(joined)) break;
    cursor = consumeModifiers(codePoints, cursor + 2);
  }

  return cursor;
}

function codePointWeight(code: number): number {
  if (code <= 0x10ff) return 100;
  if (code >= 0x2000 && code <= 0x200d) return 100;
  if (code >= 0x2010 && code <= 0x2017) return 100;
  if (code >= 0x2032 && code <= 0x2037) return 100;
  return 200;
}

function segmentLength(segment: string): number {
  if (!segment) return 0;

  const codePoints = Array.from(segment);
  let total = 0;

  for (let index = 0; index < codePoints.length; index += 1) {
    const character = codePoints[index]!;

    if (isEmojiStart(character) || isKeycapStart(codePoints, index)) {
      index = consumeEmoji(codePoints, index);
      total += 2;
      continue;
    }

    total += codePointWeight(character.codePointAt(0) ?? 0) / 100;
  }

  return total;
}

export function weightedLength(text: string): number {
  let total = 0;
  let cursor = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    const full = match[0];
    const trimmed = full.replace(TRAILING_PUNCTUATION, '');
    const end = start + trimmed.length;

    total += segmentLength(text.slice(cursor, start));
    total += 23;
    total += segmentLength(text.slice(end, start + full.length));

    cursor = start + full.length;
  }

  total += segmentLength(text.slice(cursor));

  return Math.round(total * 100) / 100;
}

export function countState(text: string, limit: CountLimit) {
  const length = weightedLength(text);
  const remaining = limit - length;

  return {
    length,
    limit,
    remaining,
    ratio: limit > 0 ? Math.min(1, length / limit) : 0,
    overLimit: remaining < 0,
    urls: [...text.matchAll(URL_PATTERN)].length
  };
}
