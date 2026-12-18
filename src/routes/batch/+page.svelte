<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import AuthorBadges from '#lib/components/AuthorBadges.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import PlatformLogo from '#lib/components/PlatformLogo.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import { loadTweet } from '#lib/client/api';
  import {
    buildFilename,
    extensionFromUrl,
    formatCount,
    inlineMediaSrc
  } from '#lib/client/download';
  import { downloadMediaZip, type ZipProgress } from '#lib/client/zip';
  import type { MediaPhoto, MediaVideo, Tweet } from '#lib/types';

  type BatchStatus = 'queued' | 'loading' | 'done' | 'error';

  type BatchResult = {
    url: string;
    status: BatchStatus;
    tweet: Tweet | null;
    error: string;
  };

  type BatchMedia = {
    url: string;
    thumbnail: string;
    filename: string;
    label: string;
  };

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let results = $state<BatchResult[]>([]);
  let zipBusy = $state(false);
  let zipError = $state('');
  let zipProgress = $state<ZipProgress>({ completed: 0, total: 0 });

  const urls = $derived(parseUrls(input));
  const allMedia = $derived(results.flatMap((result) => (result.tweet ? collectMedia(result.tweet) : [])));
  const readyCount = $derived(results.filter((result) => result.status === 'done').length);

  function parseUrls(value: string): string[] {
    return [...new Set(
      value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    )];
  }

  function mediaUrl(item: MediaPhoto | MediaVideo): string {
    return item.kind === 'photo' ? item.originalUrl : (item.best?.url ?? item.url);
  }

  function mediaThumbnail(item: MediaPhoto | MediaVideo): string {
    return item.kind === 'photo' ? item.originalUrl : (item.thumbnailUrl ?? '');
  }

  function filenameFor(tweet: Tweet, item: MediaPhoto | MediaVideo, index: number): string {
    const extension =
      item.kind === 'photo' ? (item.extension ?? extensionFromUrl(item.originalUrl, 'jpg')) : 'mp4';
    const tag = item.kind === 'photo' ? `photo-${index + 1}` : `${item.kind}-${index + 1}`;
    return buildFilename(['sedara', tweet.id, tag], extension);
  }

  function mediaLabel(item: MediaPhoto | MediaVideo, index: number): string {
    const kind = item.kind === 'photo' ? 'Photo' : item.kind === 'gif' ? 'GIF' : 'Video';
    return `${kind} ${index + 1}`;
  }

  function collectMedia(tweet: Tweet): BatchMedia[] {
    return tweet.media.all.map((item, index) => ({
      url: mediaUrl(item),
      thumbnail: mediaThumbnail(item),
      filename: filenameFor(tweet, item, index),
      label: mediaLabel(item, index)
    }));
  }

  function statusLabel(status: BatchStatus): string {
    if (status === 'queued') return 'Queued';
    if (status === 'loading') return 'Loading';
    if (status === 'done') return 'Ready';
    return 'Error';
  }

  async function runBatch() {
    const parsed = parseUrls(input);
    if (parsed.length === 0) {
      error = 'Paste at least one X or Bluesky post URL.';
      return;
    }
    if (parsed.length > 10) {
      error = 'Batch mode accepts up to 10 post URLs at a time.';
      return;
    }

    error = '';
    zipError = '';
    results = parsed.map((url) => ({ url, status: 'queued', tweet: null, error: '' }));
    loading = true;

    for (let index = 0; index < parsed.length; index += 1) {
      results = results.map((result, resultIndex) =>
        resultIndex === index ? { ...result, status: 'loading' } : result
      );

      try {
        const tweet = await loadTweet(parsed[index]!);
        results = results.map((result, resultIndex) =>
          resultIndex === index ? { ...result, status: 'done', tweet } : result
        );
      } catch (caught) {
        results = results.map((result, resultIndex) =>
          resultIndex === index
            ? {
                ...result,
                status: 'error',
                error: caught instanceof Error ? caught.message : 'Could not load this post.'
              }
            : result
        );
      }
    }

    loading = false;
  }

  async function downloadAllZip() {
    if (allMedia.length === 0 || zipBusy) return;

    zipBusy = true;
    zipError = '';
    zipProgress = { completed: 0, total: allMedia.length };

    try {
      await downloadMediaZip(
        allMedia.map(({ url, filename }) => ({ url, filename })),
        buildFilename(['sedara', 'batch'], 'zip'),
        (progress) => {
          zipProgress = progress;
        }
      );
    } catch (caught) {
      zipError = caught instanceof Error ? caught.message : 'Could not pack the batch.';
    } finally {
      zipBusy = false;
    }
  }

  function clear() {
    input = '';
    error = '';
    zipError = '';
    results = [];
  }
</script>

<svelte:head>
  <title>Batch Downloader · Sedara</title>
  <meta name="description" content="Load up to 10 X or Bluesky posts and download all their media as one ZIP." />
</svelte:head>

<ToolHeader
  title="Batch Downloader"
  description="Paste up to 10 X or Bluesky post URLs, fetch their media in a clean queue, preview every photo and video, then download files individually or pack the whole batch into one ZIP. Everything is fetched through the streaming proxy and zipped in your browser."
  icon="layers"
  eyebrow="Media"
/>

<div class="mt-8 space-y-6">
  <div class="card space-y-4 p-5 sm:p-6">
    <label class="block space-y-2">
      <span class="label">Post URLs</span>
      <textarea
        bind:value={input}
        class="textarea font-mono text-xs"
        rows="6"
        placeholder={'https://x.com/user/status/1234567890\nhttps://bsky.app/profile/bsky.app/post/3n2m24be4e223'}
      ></textarea>
    </label>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-xs text-mist-500">
        {urls.length}/10 URLs · one per line · X and Bluesky photos and videos are supported
      </p>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn btn-primary" onclick={runBatch} disabled={loading}>
          {#if loading}<Spinner size={15} />{/if}
          {loading ? `Loading ${readyCount}/${results.length}…` : 'Fetch media'}
        </button>
        <button type="button" class="btn btn-secondary" onclick={clear}>Clear</button>
      </div>
    </div>
  </div>

  {#if error}
    <Alert message={error} />
  {/if}
  {#if zipError}
    <Alert message={zipError} />
  {/if}

  {#if results.length > 0}
    <div class="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p class="text-sm font-semibold text-white">
          {readyCount}/{results.length} posts ready · {allMedia.length} media item{allMedia.length === 1
            ? ''
            : 's'}
        </p>
        <p class="text-xs text-mist-500">The queue loads sequentially to keep requests gentle.</p>
      </div>
      <button
        type="button"
        class="btn btn-primary"
        onclick={downloadAllZip}
        disabled={zipBusy || allMedia.length === 0}
      >
        {#if zipBusy}<Spinner size={15} />{/if}
        {zipBusy
          ? `Packing ${zipProgress.completed}/${zipProgress.total}…`
          : 'Download all (.zip)'}
      </button>
    </div>

    <div class="space-y-4">
      {#each results as result, resultIndex (resultIndex)}
        <article class="card space-y-4 p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex min-w-0 items-center gap-2">
              <span
                class="badge"
                class:badge-brand={result.status === 'loading' || result.status === 'done'}
                class:badge-aqua={result.status === 'done'}
                class:badge-muted={result.status === 'queued' || result.status === 'error'}
              >
                {statusLabel(result.status)}
              </span>
              <a
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
                class="truncate font-mono text-xs text-mist-400 hover:text-mist-200"
              >
                {result.url}
              </a>
            </div>
            {#if result.tweet}
              <span class="inline-flex items-center gap-1 text-xs text-mist-500">
                <PlatformLogo platform={result.tweet.platform} size={11} />
                {result.tweet.platform === 'bluesky' ? 'Bluesky' : 'X'}
                {#if result.tweet.stats.views !== null}
                  · {formatCount(result.tweet.stats.views)} views
                {/if}
              </span>
            {/if}
          </div>

          {#if result.status === 'loading'}
            <div class="flex items-center gap-2 text-sm text-mist-400">
              <Spinner size={16} /> Fetching metadata…
            </div>
          {:else if result.status === 'error'}
            <p class="text-sm text-rose-300">{result.error}</p>
          {:else if result.tweet}
            <div class="flex items-start gap-3">
              {#if result.tweet.author.avatarUrl}
                <img
                  src={inlineMediaSrc(result.tweet.author.avatarUrl)}
                  alt=""
                  class="h-9 w-9 shrink-0 object-cover"
                  class:rounded-md={result.tweet.author.squareAvatar}
                  class:rounded-full={!result.tweet.author.squareAvatar}
                  loading="lazy"
                />
              {/if}
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5 text-sm">
                  <span class="font-semibold text-white">{result.tweet.author.name}</span>
                  <AuthorBadges author={result.tweet.author} size={13} />
                  <span class="text-mist-500">@{result.tweet.author.screenName}</span>
                </div>
                <p class="mt-1 line-clamp-3 text-sm leading-relaxed text-mist-300">
                  {result.tweet.text}
                </p>
              </div>
            </div>

            {#if collectMedia(result.tweet).length === 0}
              <p class="text-xs text-mist-500">No downloadable media in this post.</p>
            {:else}
              <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {#each collectMedia(result.tweet) as media (media.filename)}
                  <div class="overflow-hidden rounded-xl border border-ink-700 bg-ink-900/60">
                    {#if media.thumbnail}
                      <img
                        src={inlineMediaSrc(media.thumbnail)}
                        alt=""
                        class="aspect-video w-full object-cover"
                        loading="lazy"
                      />
                    {:else}
                      <div class="grid aspect-video place-items-center text-mist-500">
                        <Icon name="video" size={24} />
                      </div>
                    {/if}
                    <div class="flex items-center justify-between gap-2 p-2.5">
                      <div class="min-w-0">
                        <p class="truncate text-xs font-semibold text-mist-200">{media.label}</p>
                        <p class="truncate text-[10px] text-mist-500">{media.filename}</p>
                      </div>
                      <DownloadButton url={media.url} filename={media.filename} label="Get" />
                    </div>
                  </div>
                {/each}
              </div>
            {/if}
          {/if}
        </article>
      {/each}
    </div>
  {/if}
</div>
