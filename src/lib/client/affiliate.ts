import { isTwitterHost, parseTweetId } from '#lib/parse';
import { loadProfile, loadTweet } from './api';
import { normalizeAvatarUrl } from './avatar';

export const AFFILIATE_CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
const CACHE_KEY = 'sedara.affiliate-cache.v1';
const RECENT_LIMIT = 8;

export type AffiliateCacheEntry = {
  key: string;
  input: string;
  avatarUrl: string;
  label: string;
  savedAt: number;
};

export type ResolvedAffiliate = {
  input: string;
  avatarUrl: string;
  label: string;
  cached: boolean;
};

function validEntry(value: unknown): value is AffiliateCacheEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<AffiliateCacheEntry>;
  return (
    typeof entry.key === 'string' &&
    typeof entry.input === 'string' &&
    typeof entry.avatarUrl === 'string' &&
    typeof entry.label === 'string' &&
    typeof entry.savedAt === 'number'
  );
}

function readEntries(): AffiliateCacheEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray((parsed as { entries?: unknown }).entries)
    ) {
      return [];
    }
    const now = Date.now();
    return (parsed as { entries: unknown[] }).entries
      .filter(validEntry)
      .filter((entry) => now - entry.savedAt < AFFILIATE_CACHE_TTL)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

function writeEntries(entries: AffiliateCacheEntry[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ entries: entries.slice(0, RECENT_LIMIT) }));
  } catch {
    // Private mode or a full quota: the badge still works for this session.
  }
}

export function affiliateCacheKey(input: string): string {
  const trimmed = input.trim();
  if (/^@?[A-Za-z0-9_]{1,15}$/.test(trimmed)) {
    return trimmed.replace(/^@/, '').toLowerCase();
  }
  if (/^id:\d{1,25}$/i.test(trimmed)) return trimmed.toLowerCase();
  if (/^\d{1,25}$/.test(trimmed)) return `id:${trimmed}`;
  return trimmed;
}

/** A direct image URL is anything outside the X/Twitter host family. */
export function isDirectAffiliateImage(input: string): boolean {
  const trimmed = input.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    return !isTwitterHost(new URL(trimmed).hostname);
  } catch {
    return false;
  }
}

export function listCachedAffiliates(): AffiliateCacheEntry[] {
  return readEntries();
}

export function getCachedAffiliate(input: string): ResolvedAffiliate | null {
  const key = affiliateCacheKey(input);
  const entry = readEntries().find((candidate) => candidate.key === key);
  return entry
    ? {
        input: entry.input,
        avatarUrl: entry.avatarUrl,
        label: entry.label,
        cached: true
      }
    : null;
}

function rememberAffiliate(input: string, avatarUrl: string, label: string): ResolvedAffiliate {
  const key = affiliateCacheKey(input);
  const entry: AffiliateCacheEntry = {
    key,
    input: input.trim(),
    avatarUrl,
    label,
    savedAt: Date.now()
  };
  const entries = readEntries().filter((candidate) => candidate.key !== key);
  writeEntries([entry, ...entries]);

  return { input: entry.input, avatarUrl, label, cached: false };
}

/** Resolves an @handle, id:123, profile/tweet URL, or direct image URL to an avatar. */
export async function resolveAffiliateInput(input: string): Promise<ResolvedAffiliate> {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Enter an @handle, user ID, tweet URL, or image URL.');

  if (isDirectAffiliateImage(trimmed)) {
    return rememberAffiliate(trimmed, normalizeAvatarUrl(trimmed), 'Custom affiliate');
  }

  const cached = getCachedAffiliate(trimmed);
  if (cached) return cached;

  let avatarUrl = '';
  let label = 'Affiliation';

  try {
    const profile = await loadProfile(trimmed);
    avatarUrl = normalizeAvatarUrl(profile.avatar.full || profile.user.avatarUrl);
    label = profile.user.name || `@${profile.user.screenName}`;
  } catch (profileError) {
    if (!parseTweetId(trimmed)) throw profileError;
    const tweet = await loadTweet(trimmed);
    avatarUrl = normalizeAvatarUrl(tweet.author.avatarUrl);
    label = tweet.author.name || `@${tweet.author.screenName}`;
  }

  if (!avatarUrl) throw new Error('That account has no avatar to use.');
  return rememberAffiliate(trimmed, avatarUrl, label);
}
