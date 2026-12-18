<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import CopyButton from '#lib/components/CopyButton.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import AuthorBadges from '#lib/components/AuthorBadges.svelte';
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
          extensionFromUrl(profile.avatar.full, profile.platform === 'bluesky' ? 'webp' : 'jpg')
        )
      : 'avatar.jpg'
  );

  const bannerFilename = $derived(
    profile
      ? buildFilename(
          ['sedara', profile.user.screenName || profile.user.id, profile.platform === 'bluesky' ? 'banner' : 'banner-1500x500'],
          extensionFromUrl(profile.banner?.full ?? '', profile.platform === 'bluesky' ? 'webp' : 'jpg')
        )
      : 'banner.jpg'
  );
</script>

<svelte:head>
  <title>Avatar & Banner Downloader · Sedara</title>
  <meta name="description" content="Download full-size X and Bluesky avatars and profile banners." />
</svelte:head>

<ToolHeader
  title="Avatar & Banner"
  description="Download full-size avatars and banners from X and Bluesky. For X, Sedara strips size suffixes such as _normal and _200x200; for Bluesky it uses the CDN's original avatar and banner URLs."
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
      examples={['id:783214', 'https://x.com/SpaceX/status/1732824684683784516', '@bsky.app']}
      hint="X handles, profile URLs, tweet URLs and numeric user IDs work. Bluesky @handles, DIDs and bsky.app profile/post URLs work too."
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
            class="h-28 w-28 object-cover ring-2 ring-ink-600"
            class:rounded-md={profile.user.squareAvatar}
            class:rounded-full={!profile.user.squareAvatar}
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
          <span class="badge-brand">{profile.platform === 'bluesky' ? 'Original' : '1500×500'}</span>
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
            <AuthorBadges author={profile.user} size={16} />
          </div>
          <p class="text-sm text-mist-500">@{profile.user.screenName}</p>
          <span class="mt-1 inline-flex items-center rounded-md border border-ink-700 px-1.5 py-0.5 text-[10px] font-semibold text-mist-400">
            {profile.platform === 'bluesky' ? 'Bluesky' : 'X'}
          </span>
        </div>
        <div class="flex flex-wrap gap-2">
          {#if profile.platform === 'bluesky'}
            <a class="btn btn-secondary btn-sm" href="/bsky-media?actor={encodeURIComponent(profile.user.screenName || profile.user.id)}">
              Media grid
            </a>
          {/if}
          <a
            class="btn btn-secondary btn-sm"
            href={profile.user.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open profile
          </a>
        </div>
      </div>

      <dl class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
          <dt class="label">{profile.platform === 'bluesky' ? 'DID' : 'User ID'}</dt>
          <dd class="mt-1 font-mono text-sm break-all text-white">{profile.user.id || '—'}</dd>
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

      {#if profile.user.description}
        <p class="mt-4 text-sm leading-relaxed whitespace-pre-wrap text-mist-300">
          {profile.user.description}
        </p>
      {/if}

      {#if profile.user.joined}
        <p class="mt-3 text-xs text-mist-500">
          Joined {new Date(profile.user.joined).toLocaleDateString('en', {
            dateStyle: 'medium',
            timeZone: 'UTC'
          })}
        </p>
      {/if}
    </section>
  {/if}
</div>
