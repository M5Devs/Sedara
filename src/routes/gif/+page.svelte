<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import ProgressBar from '#lib/components/ProgressBar.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import TweetPreview from '#lib/components/TweetPreview.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import { loadTweet } from '#lib/client/api';
  import { downloadBlob, downloadHref, formatDuration, inlineMediaSrc } from '#lib/client/download';
  import { buildMediaFilename } from '#lib/filename';
  import { convertMp4ToGif } from '#lib/client/gif';
  import type { MediaVideo, Tweet } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let tweet = $state<Tweet | null>(null);

  let convertingId = $state<string | null>(null);
  let progress = $state(0);
  let stage = $state('');
  let convertError = $state('');
  let controller: AbortController | null = null;

  const gifs = $derived(
    tweet?.platform === 'bluesky' ? tweet.media.videos : (tweet?.media.gifs ?? [])
  );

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

  function filenameFor(index: number, extension: 'mp4' | 'gif'): string {
    return buildMediaFilename({
      authorName: tweet?.author.name || tweet?.author.screenName,
      text: tweet?.text,
      tweetId: tweet?.id,
      extension,
      index,
      total: gifs.length
    });
  }

  async function convert(gif: MediaVideo, index: number) {
    if (convertingId || !gif.best) return;

    convertingId = gif.id;
    progress = 0;
    stage = 'Starting…';
    convertError = '';
    controller = new AbortController();

    try {
      const maxWidth = gif.width && gif.width > 0 ? Math.min(480, gif.width) : 480;
      const blob = await convertMp4ToGif(downloadHref(gif.best.url), {
        maxWidth,
        signal: controller.signal,
        onProgress: ({ ratio, message }) => {
          progress = ratio;
          stage = message;
        }
      });

      downloadBlob(blob, filenameFor(index, 'gif'));
      stage = 'Saved to your downloads.';
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        stage = 'Conversion cancelled.';
      } else {
        convertError = caught instanceof Error ? caught.message : 'Conversion failed.';
      }
    } finally {
      convertingId = null;
      controller = null;
    }
  }

  function cancel() {
    controller?.abort();
  }
</script>

<svelte:head>
  <title>GIF Downloader · Sedara</title>
  <meta name="description" content="Download X GIFs and Bluesky videos as MP4 loops, or convert them to true .gif files in your browser." />
</svelte:head>

<ToolHeader
  title="GIF Downloader"
  description="X stores GIFs as silent MP4 loops, and Bluesky posts can carry MP4 video. Grab the MP4 instantly, or convert it to a real .gif with the lightweight gifenc encoder — entirely in your browser, with no upload, no WASM, and no server-side ffmpeg."
  icon="gif"
  eyebrow="Media"
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      {loading}
      submitLabel="Get GIFs"
      examples={['https://x.com/SpaceX/status/1732824684683784516', 'https://bsky.app/profile/bsky.app/post/3n4pwhcnzok2b']}
      hint="X GIFs and Bluesky videos both work. The MP4 is streamed through /api/download; conversion runs locally."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if convertError}
    <Alert
      type="error"
      title="GIF conversion failed"
      message={`${convertError} The MP4 download still works.`}
    />
  {/if}

  {#if tweet}
    <TweetPreview {tweet} />

    {#if gifs.length === 0}
      <Alert
        type="info"
        message="This post has no GIFs or videos. X GIFs and Bluesky videos appear here; regular X videos live in the Video downloader."
      />
    {:else}
      <div class="grid gap-4 lg:grid-cols-2">
        {#each gifs as gif, index (gif.id)}
          <article class="card overflow-hidden">
            <div class="relative bg-black">
              {#if gif.best}
                <video
                  class="aspect-video w-full object-contain"
                  autoplay
                  loop
                  muted
                  playsinline
                  preload="metadata"
                  poster={gif.thumbnailUrl ? inlineMediaSrc(gif.thumbnailUrl) : undefined}
                  src={inlineMediaSrc(gif.best.url)}
                ></video>
              {/if}
              <span class="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] text-white">
                {#if gif.duration}{formatDuration(gif.duration)} · {/if}{tweet.platform === 'bluesky' ? 'video' : 'loop'}
              </span>
            </div>

            <div class="space-y-4 p-4">
              <div class="flex flex-wrap items-center gap-2 text-xs text-mist-400">
                <span class="chip">{tweet.platform === 'bluesky' ? 'Video' : 'GIF'} {index + 1}</span>
                {#if gif.width && gif.height}
                  <span class="chip">{gif.width}×{gif.height}</span>
                {/if}
                <span class="chip">{tweet.platform === 'bluesky' ? '.mp4' : '.mp4 loop'}</span>
              </div>

              <div class="flex flex-wrap gap-2">
                {#if gif.best}
                  <DownloadButton
                    url={gif.best.url}
                    filename={filenameFor(index, 'mp4')}
                    label="Download MP4 (Fast)"
                    variant="primary"
                  />
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    disabled={convertingId !== null}
                    onclick={() => convert(gif, index)}
                  >
                    <Icon name="gif" size={14} />
                    {convertingId === gif.id ? 'Converting…' : 'Convert & Download as .GIF'}
                  </button>
                {/if}
              </div>

              {#if convertingId === gif.id}
                <div class="space-y-2 rounded-xl border border-ink-700 bg-ink-900/70 p-3">
                  <ProgressBar value={progress} label={stage} />
                  <div class="flex items-center justify-between text-[11px] text-mist-500">
                    <span>Encoding at up to 480px wide, 15 fps in your browser.</span>
                    <button type="button" class="btn btn-ghost btn-sm" onclick={cancel}>Cancel</button>
                  </div>
                </div>
              {:else if stage && !convertingId}
                <p class="text-[11px] text-mist-500">{stage}</p>
              {/if}
            </div>
          </article>
        {/each}
      </div>

      <Alert
        type="info"
        title="About .GIF conversion"
        message="Conversion runs entirely in your browser with gifenc (~9 KB) — no WASM and no CDN downloads. Frames are sampled at 15 fps and capped at 480px wide, so files stay fast and shareable. Bluesky videos are converted the same way."
      />
    {/if}
  {/if}
</div>
