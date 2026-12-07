<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import TweetPreview from '#lib/components/TweetPreview.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import { loadTweet } from '#lib/client/api';
  import {
    buildFilename,
    downloadHref,
    extensionFromUrl,
    inlineMediaSrc
  } from '#lib/client/download';
  import type { MediaPhoto, Tweet } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let tweet = $state<Tweet | null>(null);

  const photos = $derived(tweet?.media.photos ?? []);

  async function run() {
    loading = true;
    error = '';
    try {
      tweet = await loadTweet(input);
    } catch (caught) {
      tweet = null;
      error = caught instanceof Error ? caught.message : 'Something went wrong.';
    } finally {
      loading = false;
    }
  }

  function filenameFor(photo: MediaPhoto, index: number): string {
    const extension = extensionFromUrl(photo.originalUrl, 'jpg');
    return buildFilename(['sedara', tweet?.id, `photo-${index + 1}`], extension);
  }

  function downloadAll() {
    photos.forEach((photo, index) => {
      window.setTimeout(() => {
        const anchor = document.createElement('a');
        anchor.href = downloadHref(photo.originalUrl, filenameFor(photo, index));
        anchor.rel = 'noopener';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      }, index * 400);
    });
  }
</script>

<svelte:head>
  <title>Photo Downloader · Sedara</title>
  <meta name="description" content="Download every photo from a tweet at original resolution." />
</svelte:head>

<ToolHeader
  title="Photo Downloader"
  description="Paste a tweet URL and get every attached photo at full resolution. Sedara rewrites the CDN URL to ?name=orig, which returns the untouched upload instead of a resized copy."
  icon="photo"
  eyebrow="Media"
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      {loading}
      submitLabel="Get photos"
      examples={['https://x.com/SpaceX/status/1732824684683784516']}
      hint="Works with x.com, twitter.com, fxtwitter.com and bare numeric tweet IDs."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if tweet}
    <TweetPreview {tweet} />

    {#if photos.length === 0}
      <Alert
        type="info"
        message="This tweet has no photos. Try the Video or GIF downloader instead."
      />
    {:else}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-white">
            {photos.length} photo{photos.length === 1 ? '' : 's'}
          </h2>
          <p class="text-xs text-mist-500">All URLs are forced to <span class="kbd">name=orig</span>.</p>
        </div>
        {#if photos.length > 1}
          <button type="button" class="btn btn-secondary btn-sm" onclick={downloadAll}>
            <Icon name="layers" size={14} />
            Download all
          </button>
        {/if}
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        {#each photos as photo, index (photo.originalUrl)}
          <figure class="card overflow-hidden">
            <div class="relative bg-ink-900">
              <img
                src={inlineMediaSrc(photo.originalUrl)}
                alt={photo.altText ?? `Photo ${index + 1} from the tweet`}
                class="aspect-[4/3] w-full object-contain"
                loading="lazy"
              />
              <span class="absolute top-2 right-2 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[11px] text-white">
                {photo.width && photo.height ? `${photo.width}×${photo.height}` : 'original'}
              </span>
            </div>

            <figcaption class="space-y-3 p-4">
              {#if photo.altText}
                <p class="text-xs leading-relaxed text-mist-400">{photo.altText}</p>
              {:else}
                <p class="text-xs text-mist-500">Photo {index + 1}</p>
              {/if}

              <div class="flex flex-wrap gap-2">
                <DownloadButton
                  url={photo.originalUrl}
                  filename={filenameFor(photo, index)}
                  label="Download original"
                />
                <a
                  class="btn btn-secondary btn-sm"
                  href={photo.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open
                  <Icon name="external" size={13} />
                </a>
              </div>
            </figcaption>
          </figure>
        {/each}
      </div>
    {/if}
  {/if}
</div>
