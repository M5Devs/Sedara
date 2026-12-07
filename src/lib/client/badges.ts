import type { AffiliateDirectory, TweetAuthor, VerificationType } from '#lib/types';
import directoryData from '#lib/data/affiliates.json';
import { normalizeAvatarUrl } from './avatar';

export type VerificationChoice = 'auto' | VerificationType | 'none';
export type AffiliateChoice = 'auto' | 'none' | 'x' | 'spacex' | 'tesla' | 'custom';
export type AffiliatePresetId = Exclude<AffiliateChoice, 'auto' | 'none' | 'custom'>;

export type AffiliatePreset = {
  id: AffiliatePresetId;
  label: string;
  badgeUrl: string;
  description: string;
};

const directory = directoryData as AffiliateDirectory;
const directoryByHandle = new Map(
  directory.affiliates.map((entry) => [entry.handle.toLowerCase(), entry])
);
const directoryById = new Map(
  directory.affiliates
    .filter((entry): entry is typeof entry & { id: string } => Boolean(entry.id))
    .map((entry) => [entry.id, entry])
);

export const VERIFICATION_OPTIONS: Array<{ value: VerificationChoice; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'blue', label: 'Blue' },
  { value: 'gold', label: 'Gold (Square Avatar)' },
  { value: 'gray', label: 'Gray' },
  { value: 'none', label: 'None' }
];

export const AFFILIATE_OPTIONS: Array<{ value: AffiliateChoice; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'none', label: 'None' },
  { value: 'x', label: 'X' },
  { value: 'spacex', label: 'SpaceX' },
  { value: 'tesla', label: 'Tesla' },
  { value: 'custom', label: 'Custom' }
];

export const AFFILIATE_PRESETS: Record<AffiliatePresetId, AffiliatePreset> = {
  x: {
    id: 'x',
    label: 'X',
    badgeUrl: 'https://pbs.twimg.com/profile_images/1955359038532653056/OSHY3ewP_400x400.jpg',
    description: 'X'
  },
  spacex: {
    id: 'spacex',
    label: 'SpaceX',
    badgeUrl: 'https://pbs.twimg.com/profile_images/1697749409851985920/HbrI04tM_400x400.jpg',
    description: 'SpaceX'
  },
  tesla: {
    id: 'tesla',
    label: 'Tesla',
    badgeUrl: 'https://pbs.twimg.com/profile_images/1337607516008501250/6Ggc4S5n_400x400.png',
    description: 'Tesla'
  }
};

export function resolveVerification(
  author: TweetAuthor,
  choice: VerificationChoice
): VerificationType | null {
  if (choice === 'auto') return author.verification ?? (author.verified ? 'blue' : null);
  return choice === 'none' ? null : choice;
}

export function resolveSquareAvatar(author: TweetAuthor, choice: VerificationChoice): boolean {
  if (choice === 'gold') return true;
  if (choice === 'blue' || choice === 'gray') return false;
  return author.squareAvatar;
}

export function resolveAffiliate(
  author: TweetAuthor,
  choice: AffiliateChoice,
  customUrl = '',
  customLabel = ''
): Pick<AffiliatePreset, 'badgeUrl' | 'description'> | null {
  if (choice === 'auto') {
    const curated =
      directoryByHandle.get(author.screenName.toLowerCase()) ?? directoryById.get(author.id);
    if (curated) {
      return {
        badgeUrl: normalizeAvatarUrl(curated.badgeUrl),
        description: curated.organization
      };
    }

    return author.affiliation?.badgeUrl
      ? {
          badgeUrl: normalizeAvatarUrl(author.affiliation.badgeUrl),
          description: author.affiliation.description ?? 'Affiliation'
        }
      : null;
  }
  if (choice === 'none') return null;
  if (choice === 'custom') {
    const badgeUrl = normalizeAvatarUrl(customUrl);
    return badgeUrl ? { badgeUrl, description: customLabel || 'Affiliation' } : null;
  }
  const preset = AFFILIATE_PRESETS[choice];
  return { ...preset, badgeUrl: normalizeAvatarUrl(preset.badgeUrl) };
}
