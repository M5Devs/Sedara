<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import CopyButton from '#lib/components/CopyButton.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import AuthorBadges from '#lib/components/AuthorBadges.svelte';
  import { loadProfile, loadTweet } from '#lib/client/api';
  import { formatCount, formatTimestamp } from '#lib/client/download';
  import { parseProfileTarget } from '#lib/parse';
  import { formatDateTime, snowflakeToDate } from '#lib/snowflake';
  import type { Profile, Tweet } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let tweet = $state<Tweet | null>(null);
  let profile = $state<Profile | null>(null);

  const tweetSnowflake = $derived(
    tweet?.platform === 'x' ? formatDateTime(snowflakeToDate(tweet.id)) : null
  );
  const authorSnowflake = $derived(
    tweet?.platform === 'x' ? formatDateTime(snowflakeToDate(tweet.author.id)) : null
  );
  const profileSnowflake = $derived(
    profile?.platform === 'x' ? formatDateTime(snowflakeToDate(profile.user.id)) : null
  );

  async function run() {
    loading = true;
    error = '';
    tweet = null;
    profile = null;

    try {
      const target = parseProfileTarget(input);
      if (!target) {
        throw new Error('Paste an X or Bluesky post/profile URL, @handle, DID, or numeric ID.');
      }

      if (target.kind === 'post') {
        tweet = await loadTweet(input);
      } else {
        profile = await loadProfile(input);
      }
    } catch (caught) {
      error = caught instanceof Error ? caught.message : 'Something went wrong.';
    } finally {
      loading = false;
    }
  }
</script>

{#snippet row(label: string, value: string, copy = true)}
  <div
    class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-700 bg-ink-900/60 px-3 py-2"
  >
    <span class="label">{label}</span>
    <div class="flex min-w-0 items-center gap-2">
      <span class="font-mono text-xs break-all text-mist-200">{value || '—'}</span>
      {#if copy && value}
        <CopyButton text={value} label="Copy" />
      {/if}
    </div>
  </div>
{/snippet}

<svelte:head>
  <title>ID Finder · Sedara</title>
  <meta
    name="description"
    content="Extract numeric X user and tweet IDs, Bluesky DIDs and record keys, account metadata and snowflake timestamps."
  />
</svelte:head>

<ToolHeader
  title="ID Finder"
  description="Pull the IDs behind any X post or account, plus Bluesky DIDs and record keys. X IDs are snowflakes, so Sedara also decodes the creation timestamp stored in the high bits."
  icon="id"
  eyebrow="Utilities"
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      {loading}
      submitLabel="Extract IDs"
      examples={[
        'https://x.com/SpaceX/status/1732824684683784516',
        'https://bsky.app/profile/bsky.app/post/3n2m24be4e223',
        '@bsky.app'
      ]}
      hint="X post URLs return tweet and author IDs. Bluesky post URLs return the DID, handle, record key and AT URI."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if tweet}
    <section class="card space-y-3 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-semibold text-white">
          {tweet.platform === 'bluesky' ? 'Bluesky post' : 'Tweet'}
        </h2>
        <div class="flex items-center gap-1.5">
          <span class="chip">@{tweet.author.screenName}</span>
          <AuthorBadges author={tweet.author} size={14} />
        </div>
      </div>

      {@render row(tweet.platform === 'bluesky' ? 'Record key' : 'Tweet ID', tweet.id)}
      {@render row(tweet.platform === 'bluesky' ? 'Author DID' : 'Author ID', tweet.author.id)}
      {#if tweet.uri}
        {@render row('AT URI', tweet.uri)}
      {/if}
      {@render row('Username', tweet.author.screenName)}
      {@render row('Display name', tweet.author.name)}
      {@render row('Posted at', formatTimestamp(tweet.createdAtTimestamp), false)}
      {#if tweet.platform === 'x'}
        {@render row('Snowflake time', tweetSnowflake ?? '', false)}
        {@render row('Author snowflake', authorSnowflake ?? '', false)}
      {/if}
      {@render row('Post URL', tweet.url)}
    </section>

    <section class="card p-5">
      <h2 class="text-lg font-semibold text-white">Account</h2>
      <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Followers</p>
          <p class="mt-1 text-sm text-white">{formatCount(tweet.author.followers)}</p>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Following</p>
          <p class="mt-1 text-sm text-white">{formatCount(tweet.author.following)}</p>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Posts</p>
          <p class="mt-1 text-sm text-white">{formatCount(tweet.author.tweets)}</p>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Media</p>
          <p class="mt-1 text-sm text-white">{formatCount(tweet.author.mediaCount)}</p>
        </div>
      </div>
    </section>
  {:else if profile}
    <section class="card space-y-3 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-semibold text-white">Account</h2>
        <div class="flex items-center gap-1.5">
          <span class="chip">@{profile.user.screenName}</span>
          <AuthorBadges author={profile.user} size={14} />
        </div>
      </div>

      {@render row(profile.platform === 'bluesky' ? 'DID' : 'User ID', profile.user.id)}
      {@render row('Username', profile.user.screenName)}
      {@render row('Display name', profile.user.name)}
      {@render row('Joined', profile.user.joined ?? '', false)}
      {#if profile.platform === 'x'}
        {@render row('Snowflake time', profileSnowflake ?? '', false)}
      {/if}
      {@render row('Website', profile.user.website?.url ?? '')}
      {@render row('Location', profile.user.location, false)}
      {@render row('Profile URL', profile.user.url)}
    </section>

    <section class="card p-5">
      <h2 class="text-lg font-semibold text-white">Stats</h2>
      <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Followers</p>
          <p class="mt-1 text-sm text-white">{formatCount(profile.user.followers)}</p>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Following</p>
          <p class="mt-1 text-sm text-white">{formatCount(profile.user.following)}</p>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Posts</p>
          <p class="mt-1 text-sm text-white">{formatCount(profile.user.tweets)}</p>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <p class="label">Media</p>
          <p class="mt-1 text-sm text-white">{formatCount(profile.user.mediaCount)}</p>
        </div>
      </div>
    </section>
  {/if}

  <p class="text-[11px] leading-relaxed text-mist-500">
    X snowflake time = <span class="kbd">(id &gt;&gt; 22) + 1288834974657</span> milliseconds.
    Bluesky accounts use DIDs, and posts use AT URIs with a record key (rkey).
  </p>
</div>
