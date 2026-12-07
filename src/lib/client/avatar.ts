const AVATAR_SIZE_SUFFIX = /_(?:normal|mini|bigger|reasonably_small|\d+x\d+)(\.[A-Za-z0-9]+)$/i;

/** Removes X's `_normal` / `_200x200` style suffix from a profile image URL. */
export function normalizeAvatarUrl(input: string | null | undefined): string {
  if (!input) return '';
  const trimmed = input.trim();

  try {
    const url = new URL(trimmed);
    if (url.hostname === 'pbs.twimg.com' && url.pathname.startsWith('/profile_images/')) {
      url.pathname = url.pathname.replace(AVATAR_SIZE_SUFFIX, '$1');
      return url.toString();
    }
  } catch {
    // Keep non-URL values (for example local badge paths) untouched.
  }

  return trimmed;
}
