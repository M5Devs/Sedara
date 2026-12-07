<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import CopyButton from '#lib/components/CopyButton.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import VerifiedBadge from '#lib/components/VerifiedBadge.svelte';
  import { loadProfile, loadTweet } from '#lib/client/api';
  import { formatCount, formatTimestamp } from '#lib/client/download';
  import { parseHandle, parseTweetId } from '#lib/parse';
  import { formatDateTime, snowflakeToDate } from '#lib/snowflake';
  import type { Profile, Tweet } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let tweet = $state<Tweet | null>(null);
  let profile = $state<Profile | null>(null);

  const tweetSnowflake = $derived(tweet ? formatDateTime(snowflakeToDate(tweet.id)) : null);
  const authorSnowflake = $derived(
    tweet ? formatDateTime(snowflakeToDate(tweet.author.id)) : null
  );
  const profileSnowflake = $derived(
    profile ? formatDateTime(snowflakeToDate(profile.user.id)) : null
  );

  async function run() {
    loading = true;
    error = '';
    tweet = null;
    profile = null;

    try {
      const tweetId = parseTweetId(input);

      if (tweetId) {
        tweet = await loadTweet(tweetId);
      } else {
        const handle = parseHandle(input);
        if (!handle) {
          throw new Error('Paste a tweet URL, numeric ID, @handle or profile URL.');
        }
        profile = await loadProfile(handle);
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
  <meta name="description" content="Extract numeric X user and tweet IDs, account metadata and snowflake timestamps." />
</svelte:head>

<ToolHeader
  title="ID Finder"
  description="Pull the numeric IDs behind any tweet or account. X IDs are snowflakes, so Sedara also decodes the creation timestamp stored in the high bits — useful for archival and verification."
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
      examples={['https://x.com/SpaceX/status/1732824684683784516', '@SpaceX']}
      hint="A tweet URL returns both tweet and author IDs. A handle returns account metadata."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if tweet}
    <section class="card space-y-3 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-semibold text-white">Tweet</h2>
        <div class="flex items-center gap-1.5">
          <span class="chip">@{tweet.author.screenName}</span>
          {#if tweet.author.verification}
            <VerifiedBadge kind={tweet.author.verification} size={14} />
          {:else if tweet.author.verified}
            <VerifiedBadge kind="blue" size={14} />
          {/if}
        </div>
      </div>

      {@render row('Tweet ID', tweet.id)}
      {@render row('Author ID', tweet.author.id)}
      {@render row('Username', tweet.author.screenName)}
      {@render row('Display name', tweet.author.name)}
      {@render row('Posted at', formatTimestamp(tweet.createdAtTimestamp), false)}
      {@render row('Snowflake time', tweetSnowflake ?? '', false)}
      {@render row('Tweet URL', tweet.url)}
      {@render row('Author snowflake', authorSnowflake ?? '', false)}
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
          {#if profile.user.verification}
            <VerifiedBadge kind={profile.user.verification} size={14} />
          {:else if profile.user.verified}
            <VerifiedBadge kind="blue" size={14} />
          {/if}
        </div>
      </div>

      {@render row('User ID', profile.user.id)}
      {@render row('Username', profile.user.screenName)}
      {@render row('Display name', profile.user.name)}
      {@render row('Joined', profile.user.joined ?? '', false)}
      {@render row('Snowflake time', profileSnowflake ?? '', false)}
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
    Snowflake time = <span class="kbd">(id &gt;&gt; 22) + 1288834974657</span> milliseconds. Account
    IDs and tweet IDs share the same epoch, so both decode to real timestamps.
  </p>
</div>
