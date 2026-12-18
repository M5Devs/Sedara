<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import TweetPreview from '#lib/components/TweetPreview.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import { loadTweet } from '#lib/client/api';
  import { copyText, downloadHref, extensionFromUrl, inlineMediaSrc } from '#lib/client/download';
  import { buildMediaFilename } from '#lib/filename';
  import { downloadMediaZip, type ZipProgress } from '#lib/client/zip';
  import type { MediaPhoto, Tweet } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let tweet = $state<Tweet | null>(null);
  let copiedAlt = $state<number | null>(null);
  let copyError = $state('');
  let zipBusy = $state(false);
  let zipError = $state('');
  let zipProgress = $state<ZipProgress>({ completed: 0, total: 0 });
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const photos = $derived(tweet?.media.photos ?? []);

  async function run() {
    loading = true;
    error = '';
    copyError = '';
    zipError = '';
    copiedAlt = null;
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
    return buildMediaFilename({
      authorName: tweet?.author.name || tweet?.author.screenName,
      text: tweet?.text,
      tweetId: tweet?.id,
      extension: photo.extension ?? extensionFromUrl(photo.originalUrl, 'jpg'),
      index,
      total: photos.length
    });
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

  async function copyAlt(photo: MediaPhoto, index: number) {
    if (!photo.altText) return;

    copyError = '';
    try {
      await copyText(photo.altText);
      copiedAlt = index;
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedAlt = null;
      }, 1800);
    } catch {
      copyError = 'Could not copy the alt text.';
    }
  }

  async function downloadZip() {
    if (!tweet || photos.length < 2 || zipBusy) return;

    zipBusy = true;
    zipError = '';
    zipProgress = { completed: 0, total: photos.length };

    try {
      const entries = photos.map((photo, index) => ({
        url: photo.originalUrl,
        filename: filenameFor(photo, index)
      }));
      await downloadMediaZip(
        entries,
        buildMediaFilename({
          authorName: tweet.author.name || tweet.author.screenName,
          text: tweet.text,
          tweetId: tweet.id,
          extension: 'zip'
        }),
        (progress) => {
          zipProgress = progress;
        }
      );
    } catch (caught) {
      zipError = caught instanceof Error ? caught.message : 'Could not pack the photos.';
    } finally {
      zipBusy = false;
    }
  }
</script>

<svelte:head>
  <title>Photo Downloader · Sedara</title>
  <meta name="description" content="Download every photo from an X or Bluesky post at original resolution." />
</svelte:head>

<ToolHeader
  title="Photo Downloader"
  description="Paste an X or Bluesky post URL and get every attached photo at full resolution. For X, Sedara rewrites the CDN URL to ?name=orig; Bluesky photos use the feed_fullsize CDN URL."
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
      examples={['https://x.com/SpaceX/status/1732824684683784516', 'https://bsky.app/profile/bsky.app/post/3n2m24be4e223']}
      hint="Works with x.com, twitter.com, fxtwitter.com, bsky.app post URLs and bare numeric tweet IDs."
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
        message="This post has no photos. Try the Video or GIF downloader instead."
      />
    {:else}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-white">
            {photos.length} photo{photos.length === 1 ? '' : 's'}
          </h2>
          <p class="text-xs text-mist-500">
            {tweet.platform === 'bluesky'
              ? 'Bluesky photos use the full-size CDN URL.'
              : 'All URLs are forced to name=orig.'}
          </p>
        </div>
        {#if photos.length > 1}
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn btn-primary btn-sm" onclick={downloadZip} disabled={zipBusy}>
              {#if zipBusy}<Spinner size={14} />{/if}
              {zipBusy
                ? `Packing ${zipProgress.completed}/${zipProgress.total}…`
                : 'Download All (.zip)'}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" onclick={downloadAll}>
              <Icon name="layers" size={14} />
              Download individually
            </button>
          </div>
        {/if}
      </div>

      {#if zipError}
        <Alert message={zipError} />
      {/if}
      {#if copyError}
        <Alert message={copyError} />
      {/if}

      <div class="grid gap-4 sm:grid-cols-2">
        {#each photos as photo, index (photo.originalUrl)}
          <figure class="card overflow-hidden">
            <div class="relative bg-ink-900">
              <img
                src={inlineMediaSrc(photo.originalUrl)}
                alt={photo.altText ?? `Photo ${index + 1} from the post`}
                class="aspect-[4/3] w-full object-contain"
                loading="lazy"
              />
              <span class="absolute top-2 right-2 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[11px] text-white">
                {photo.width && photo.height ? `${photo.width}×${photo.height}` : 'original'}
              </span>
            </div>

            <figcaption class="space-y-3 p-4">
              {#if photo.altText}
                <div class="space-y-2">
                  <p class="text-xs leading-relaxed text-mist-400">{photo.altText}</p>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    onclick={() => copyAlt(photo, index)}
                  >
                    <Icon name={copiedAlt === index ? 'check' : 'copy'} size={13} />
                    {copiedAlt === index ? 'Copied!' : 'Copy Alt Text'}
                  </button>
                </div>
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
