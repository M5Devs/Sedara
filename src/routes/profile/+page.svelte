<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import CopyButton from '#lib/components/CopyButton.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import VerifiedBadge from '#lib/components/VerifiedBadge.svelte';
  import { loadProfile } from '#lib/client/api';
  import {
    buildFilename,
    extensionFromUrl,
    formatCount,
    inlineMediaSrc
  } from '#lib/client/download';
  import type { Profile } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let profile = $state<Profile | null>(null);

  async function run() {
    loading = true;
    error = '';
    try {
      profile = await loadProfile(input);
    } catch (caught) {
      profile = null;
      error = caught instanceof Error ? caught.message : 'Something went wrong.';
    } finally {
      loading = false;
    }
  }

  const avatarFilename = $derived(
    profile
      ? buildFilename(
          ['sedara', profile.user.screenName || profile.user.id, 'avatar'],
          extensionFromUrl(profile.avatar.full, 'jpg')
        )
      : 'avatar.jpg'
  );

  const bannerFilename = $derived(
    profile
      ? buildFilename(
          ['sedara', profile.user.screenName || profile.user.id, 'banner-1500x500'],
          extensionFromUrl(profile.banner?.full ?? '', 'jpg')
        )
      : 'banner.jpg'
  );
</script>

<svelte:head>
  <title>Avatar & Banner Downloader · Sedara</title>
  <meta name="description" content="Download full-size X avatars and 1500x500 profile banners." />
</svelte:head>

<ToolHeader
  title="Avatar & Banner"
  description="X serves avatars with size suffixes such as _normal and _200x200. Sedara strips them to reach the full upload, and asks the banner endpoint for the 1500×500 crop."
  icon="user"
  eyebrow="Media"
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      {loading}
      submitLabel="Get profile"
      examples={['id:783214', 'https://x.com/SpaceX/status/1732824684683784516', '@X']}
      hint="Handles, profile URLs, tweet URLs and numeric user IDs all work. Paste a tweet URL if a username lookup fails."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if profile}
    <div class="grid gap-4 lg:grid-cols-2">
      <section class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-700/70 px-4 py-3">
          <h2 class="text-sm font-semibold text-white">Profile picture</h2>
          <span class="badge-brand">Full size</span>
        </div>

        <div class="grid gap-4 p-4 sm:grid-cols-[112px_minmax(0,1fr)]">
          <img
            src={inlineMediaSrc(profile.avatar.full)}
            alt={`${profile.user.name} avatar`}
            class="h-28 w-28 rounded-full object-cover ring-2 ring-ink-600"
          />

          <div class="min-w-0 space-y-2">
            <p class="label">Resolved URL</p>
            <p class="font-mono text-[11px] leading-relaxed break-all text-mist-300">
              {profile.avatar.full}
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <DownloadButton
                url={profile.avatar.full}
                filename={avatarFilename}
                label="Download avatar"
              />
              <CopyButton text={profile.avatar.full} label="Copy URL" />
            </div>
          </div>
        </div>
      </section>

      <section class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-700/70 px-4 py-3">
          <h2 class="text-sm font-semibold text-white">Profile banner</h2>
          <span class="badge-brand">1500×500</span>
        </div>

        {#if profile.banner}
          <div class="space-y-3 p-4">
            <img
              src={inlineMediaSrc(profile.banner.full)}
              alt={`${profile.user.name} banner`}
              class="aspect-[3/1] w-full rounded-xl border border-ink-700 object-cover"
            />
            <p class="font-mono text-[11px] leading-relaxed break-all text-mist-300">
              {profile.banner.full}
            </p>
            <div class="flex flex-wrap gap-2">
              <DownloadButton
                url={profile.banner.full}
                filename={bannerFilename}
                label="Download banner"
              />
              <CopyButton text={profile.banner.full} label="Copy URL" />
            </div>
          </div>
        {:else}
          <div class="p-4">
            <Alert type="info" message="This account does not have a profile banner." />
          </div>
        {/if}
      </section>
    </div>

    <section class="card p-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="flex min-w-0 items-center gap-1.5">
            <h2 class="truncate text-lg font-semibold text-white">{profile.user.name}</h2>
            {#if profile.user.verification}
              <VerifiedBadge kind={profile.user.verification} size={16} />
            {:else if profile.user.verified}
              <VerifiedBadge kind="blue" size={16} />
            {/if}
          </div>
          <p class="text-sm text-mist-500">@{profile.user.screenName}</p>
        </div>
        <a
          class="btn btn-secondary btn-sm"
          href={profile.user.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open profile
        </a>
      </div>

      <dl class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <dt class="label">User ID</dt>
          <dd class="mt-1 font-mono text-sm text-white">{profile.user.id || '—'}</dd>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <dt class="label">Followers</dt>
          <dd class="mt-1 text-sm text-white">{formatCount(profile.user.followers)}</dd>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <dt class="label">Following</dt>
          <dd class="mt-1 text-sm text-white">{formatCount(profile.user.following)}</dd>
        </div>
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <dt class="label">Posts</dt>
          <dd class="mt-1 text-sm text-white">{formatCount(profile.user.tweets)}</dd>
        </div>
      </dl>
    </section>
  {/if}
</div>
