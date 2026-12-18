<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import Alert from '#lib/components/Alert.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import { loadBskyMedia } from '#lib/client/api';
  import {
    buildFilename,
    extensionFromUrl,
    formatCount,
    inlineMediaSrc
  } from '#lib/client/download';
  import { downloadMediaZip, type ZipProgress } from '#lib/client/zip';
  import type { MediaPhoto, MediaVideo, Profile, Tweet } from '#lib/types';

  type GridItem = {
    tweet: Tweet;
    media: MediaPhoto | MediaVideo;
    index: number;
  };

  let input = $state('');
  let loading = $state(false);
  let loadingMore = $state(false);
  let error = $state('');
  let profile = $state<Profile | null>(null);
  let posts = $state<Tweet[]>([]);
  let cursor = $state<string | null>(null);
  let zipBusy = $state(false);
  let zipError = $state('');
  let zipProgress = $state<ZipProgress>({ completed: 0, total: 0 });

  const gridItems = $derived(
    posts.flatMap((tweet) =>
      tweet.media.all.map((media, index) => ({ tweet, media, index }) satisfies GridItem)
    )
  );
  const photos = $derived(
    gridItems.filter(
      (item): item is GridItem & { media: MediaPhoto } => item.media.kind === 'photo'
    )
  );
  const videoCount = $derived(gridItems.filter((item) => item.media.kind === 'video').length);

  function filenameFor(item: GridItem): string {
    const extension =
      item.media.kind === 'photo'
        ? (item.media.extension ?? extensionFromUrl(item.media.originalUrl, 'jpg'))
        : 'mp4';
    return buildFilename(
      ['sedara', item.tweet.author.screenName || item.tweet.id, item.tweet.id, item.index + 1],
      extension
    );
  }

  function mediaUrl(item: GridItem): string {
    return item.media.kind === 'photo'
      ? item.media.originalUrl
      : (item.media.best?.url ?? item.media.url);
  }

  function thumbnailFor(item: GridItem): string {
    return item.media.kind === 'photo'
      ? item.media.originalUrl
      : (item.media.thumbnailUrl ?? '');
  }

  async function run() {
    loading = true;
    error = '';
    zipError = '';
    profile = null;
    posts = [];
    cursor = null;

    try {
      const pageData = await loadBskyMedia(input);
      profile = pageData.profile;
      posts = pageData.posts;
      cursor = pageData.cursor;
    } catch (caught) {
      error = caught instanceof Error ? caught.message : 'Could not load that Bluesky profile.';
    } finally {
      loading = false;
    }
  }

  async function loadMore() {
    if (!cursor || loadingMore) return;
    loadingMore = true;
    zipError = '';

    try {
      const pageData = await loadBskyMedia(input, cursor);
      posts = [...posts, ...pageData.posts];
      cursor = pageData.cursor;
    } catch (caught) {
      zipError = caught instanceof Error ? caught.message : 'Could not load more media.';
    } finally {
      loadingMore = false;
    }
  }

  async function downloadAllPhotos() {
    if (photos.length === 0 || zipBusy) return;
    zipBusy = true;
    zipError = '';
    zipProgress = { completed: 0, total: photos.length };

    try {
      await downloadMediaZip(
        photos.map((item) => ({ url: mediaUrl(item), filename: filenameFor(item) })),
        buildFilename(['sedara', profile?.user.screenName ?? 'bluesky', 'photos'], 'zip'),
        (progress) => {
          zipProgress = progress;
        }
      );
    } catch (caught) {
      zipError = caught instanceof Error ? caught.message : 'Could not pack the photo grid.';
    } finally {
      zipBusy = false;
    }
  }

  onMount(() => {
    const actor = page.url.searchParams.get('actor');
    if (!actor) return;
    input = actor;
    void run();
  });
</script>

<svelte:head>
  <title>Bluesky Media Grid · Sedara</title>
  <meta
    name="description"
    content="Browse every photo and video on a Bluesky profile, download originals individually, or pack all photos into one ZIP."
  />
</svelte:head>

<ToolHeader
  title="Bluesky Media Grid"
  description="Enter any Bluesky @handle, DID, or profile URL to see every photo and video the account has posted. Download originals one by one or grab every photo in a single ZIP. No API keys, no login."
  icon="butterfly"
  eyebrow="Media"
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      {loading}
      submitLabel="Load media grid"
      examples={['@bsky.app', 'https://bsky.app/profile/bsky.app', 'did:plc:z72i7hdynmk6r22z27h6tvur']}
      hint="The grid uses the public app.bsky.feed.getAuthorFeed endpoint with filter=posts_with_media. Pagination loads 50 posts at a time."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}
  {#if zipError}
    <Alert message={zipError} />
  {/if}

  {#if profile}
    <section class="card overflow-hidden">
      {#if profile.banner}
        <div class="h-28 w-full overflow-hidden sm:h-36">
          <img
            src={inlineMediaSrc(profile.banner.full)}
            alt=""
            class="h-full w-full object-cover"
            loading="lazy"
          />
        </div>
      {/if}

      <div class="flex flex-wrap items-end justify-between gap-4 p-5">
        <div class="flex min-w-0 items-end gap-3">
          {#if profile.avatar.full}
            <img
              src={inlineMediaSrc(profile.avatar.full)}
              alt={`${profile.user.name} avatar`}
              class="h-16 w-16 shrink-0 rounded-full border-2 border-ink-900 object-cover"
              loading="lazy"
            />
          {/if}
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="truncate text-lg font-semibold text-white">{profile.user.name}</h2>
              <span class="badge-aqua">Bluesky</span>
            </div>
            <p class="text-sm text-mist-500">@{profile.user.screenName}</p>
            <p class="mt-1 font-mono text-[10px] break-all text-mist-600">{profile.user.id}</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span class="chip">{formatCount(profile.user.tweets)} posts</span>
          <span class="chip">{formatCount(profile.user.followers)} followers</span>
          <span class="chip">{gridItems.length} media loaded</span>
          <a
            class="btn btn-secondary btn-sm"
            href={profile.user.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open profile
            <Icon name="external" size={13} />
          </a>
        </div>
      </div>
    </section>

    <div class="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p class="text-sm font-semibold text-white">
          {photos.length} photo{photos.length === 1 ? '' : 's'} · {videoCount} video{videoCount === 1
            ? ''
            : 's'}
        </p>
        <p class="text-xs text-mist-500">
          {gridItems.length} media item{gridItems.length === 1 ? '' : 's'} from {posts.length} posts.
        </p>
      </div>
      <button
        type="button"
        class="btn btn-primary"
        onclick={downloadAllPhotos}
        disabled={zipBusy || photos.length === 0}
      >
        {#if zipBusy}<Spinner size={15} />{/if}
        {zipBusy
          ? `Packing ${zipProgress.completed}/${zipProgress.total}…`
          : 'Download all photos (.zip)'}
      </button>
    </div>

    {#if gridItems.length === 0}
      <div class="card p-8 text-center text-sm text-mist-400">
        This profile has no photos or videos in the loaded posts.
      </div>
    {:else}
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {#each gridItems as item (`${item.tweet.uri}-${item.index}`)}
          {@const thumbnail = thumbnailFor(item)}
          <article class="group overflow-hidden rounded-xl border border-ink-700 bg-ink-900/60">
            <div class="relative aspect-square overflow-hidden bg-ink-850">
              {#if thumbnail}
                <img
                  src={inlineMediaSrc(thumbnail)}
                  alt={item.media.kind === 'photo' ? (item.media.altText ?? '') : 'Video thumbnail'}
                  class="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  loading="lazy"
                />
              {:else}
                <div class="grid h-full place-items-center text-mist-500">
                  <Icon name="video" size={28} />
                </div>
              {/if}

              {#if item.media.kind === 'video'}
                <span
                  class="pointer-events-none absolute inset-0 grid place-items-center"
                  aria-hidden="true"
                >
                  <span class="grid h-10 w-10 place-items-center rounded-full bg-black/65 pl-0.5 text-white">
                    ▶
                  </span>
                </span>
                <span class="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  MP4
                </span>
              {:else}
                <span class="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  Photo
                </span>
              {/if}
            </div>

            <div class="space-y-2 p-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="truncate text-[11px] text-mist-400">
                  {item.tweet.id} · {item.index + 1}
                </span>
                <DownloadButton
                  url={mediaUrl(item)}
                  filename={filenameFor(item)}
                  label="Get"
                />
              </div>
              <a
                href={item.tweet.url}
                target="_blank"
                rel="noopener noreferrer"
                class="block truncate text-[10px] text-mist-600 transition hover:text-mist-300"
              >
                {item.tweet.url}
              </a>
            </div>
          </article>
        {/each}
      </div>

      {#if cursor}
        <div class="flex justify-center">
          <button type="button" class="btn btn-secondary" onclick={loadMore} disabled={loadingMore}>
            {#if loadingMore}<Spinner size={15} />{/if}
            {loadingMore ? 'Loading more…' : 'Load more posts'}
          </button>
        </div>
      {/if}
    {/if}
  {:else if !loading}
    <div class="card p-8 text-center">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-ink-700 bg-ink-900 text-brand-300">
        <Icon name="butterfly" size={22} />
      </span>
      <h2 class="mt-4 text-lg font-semibold text-white">A whole profile, at a glance</h2>
      <p class="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-mist-400">
        Paste a Bluesky profile to see its photos and videos in a square grid. Photos keep their
        original CDN resolution, and video files stream straight from the author's PDS.
      </p>
    </div>
  {/if}
</div>
