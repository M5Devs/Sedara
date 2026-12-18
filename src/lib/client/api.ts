import type { BskyMediaPage, Profile, Thread, Tweet } from '#lib/types';

async function getJson<T>(path: string): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, { headers: { accept: 'application/json' } });
  } catch {
    throw new Error('Could not reach the Sedara server. Check your connection.');
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // handled below
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : `Request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (!payload) {
    throw new Error('The server returned an empty response.');
  }

  return payload as T;
}

export async function loadTweet(
  input: string,
  options: { sizes?: boolean } = {}
): Promise<Tweet> {
  const params = new URLSearchParams({ url: input });
  if (options.sizes) params.set('sizes', '1');

  const data = await getJson<{ tweet: Tweet }>(`/api/tweet?${params.toString()}`);
  return data.tweet;
}

export async function loadThread(input: string): Promise<Thread> {
  const data = await getJson<{ thread: Thread }>(
    `/api/thread?${new URLSearchParams({ url: input }).toString()}`
  );
  return data.thread;
}

export async function loadProfile(input: string): Promise<Profile> {
  const data = await getJson<{ profile: Profile }>(`/api/profile?handle=${encodeURIComponent(input)}`);
  return data.profile;
}

export async function loadBskyMedia(actor: string, cursor?: string | null): Promise<BskyMediaPage> {
  const params = new URLSearchParams({ actor });
  if (cursor) params.set('cursor', cursor);
  return getJson<BskyMediaPage>(`/api/bsky-media?${params.toString()}`);
}
