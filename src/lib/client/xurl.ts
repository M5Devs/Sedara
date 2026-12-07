import { isTwitterHost } from '#lib/parse';

export const CLEAN_HOSTS = ['x.com', 'fxtwitter.com', 'fixupx.com', 'vxtwitter.com'] as const;

export type CleanedLink = {
  path: string;
  host: string;
  removed: string[];
  variants: Array<{ host: (typeof CLEAN_HOSTS)[number]; url: string }>;
};

/** Removes every query string and fragment from an X/Twitter-family URL. */
export function cleanXUrl(input: string): CleanedLink | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  if (!isTwitterHost(url.hostname)) return null;

  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return null;

  const removed = [...url.searchParams.keys()];
  if (url.hash) removed.push(url.hash);

  return {
    path,
    host: url.hostname.toLowerCase(),
    removed,
    variants: CLEAN_HOSTS.map((host) => ({ host, url: `https://${host}${path}` }))
  };
}
