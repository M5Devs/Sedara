<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import TweetPreview from '#lib/components/TweetPreview.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import { loadTweet } from '#lib/client/api';
  import {
    downloadBlob,
    downloadHref,
    formatBitrate,
    formatBytes,
    formatDuration,
    inlineMediaSrc
  } from '#lib/client/download';
  import { buildMediaFilename } from '#lib/filename';
  import type { MediaVariant, MediaVideo, Tweet } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let tweet = $state<Tweet | null>(null);
  let audioBusy = $state<string | null>(null);
  let audioError = $state('');

  const videos = $derived(tweet?.media.videos ?? []);

  async function run() {
    loading = true;
    error = '';
    try {
      tweet = await loadTweet(input, { sizes: true });
    } catch (caught) {
      tweet = null;
      error = caught instanceof Error ? caught.message : 'Something went wrong.';
    } finally {
      loading = false;
    }
  }

  function filenameFor(index: number): string {
    return buildMediaFilename({
      authorName: tweet?.author.name || tweet?.author.screenName,
      text: tweet?.text,
      tweetId: tweet?.id,
      extension: 'mp4',
      index,
      total: videos.length
    });
  }

  function variantMeta(variant: MediaVariant): string {
    const parts: string[] = [];

    if (variant.resolution) {
      parts.push(`${variant.resolution.width}×${variant.resolution.height}`);
    }
    if (variant.sizeBytes) {
      parts.push(`${variant.sizeEstimated ? '~' : ''}${formatBytes(variant.sizeBytes)}`);
    }

    return parts.join(' · ');
  }

  function writeAscii(view: DataView, offset: number, value: string): void {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  }

  function encodeWav(buffer: AudioBuffer): Blob {
    const channels = Math.min(buffer.numberOfChannels, 2);
    const frameCount = buffer.length;
    const dataSize = frameCount * channels * 2;
    const wav = new ArrayBuffer(44 + dataSize);
    const view = new DataView(wav);
    const sampleRate = buffer.sampleRate;

    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeAscii(view, 8, 'WAVE');
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channels * 2, true);
    view.setUint16(32, channels * 2, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    const channelData = Array.from({ length: channels }, (_, channel) =>
      buffer.getChannelData(channel)
    );
    let offset = 44;
    for (let frame = 0; frame < frameCount; frame += 1) {
      for (let channel = 0; channel < channels; channel += 1) {
        const sample = Math.max(-1, Math.min(1, channelData[channel]![frame]!));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }

    return new Blob([wav], { type: 'audio/wav' });
  }

  async function extractAudio(video: MediaVideo, variant: MediaVariant, index: number) {
    if (audioBusy) return;

    audioBusy = video.id;
    audioError = '';

    try {
      const response = await fetch(downloadHref(variant.url));
      if (!response.ok) {
        throw new Error(`Could not fetch the video (HTTP ${response.status}).`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const AudioContextClass =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (!AudioContextClass) {
        throw new Error('This browser does not support in-browser audio decoding.');
      }

      const context = new AudioContextClass();
      let decoded: AudioBuffer;
      try {
        decoded = await context.decodeAudioData(arrayBuffer);
      } finally {
        await context.close();
      }

      downloadBlob(
        encodeWav(decoded),
        buildMediaFilename({
          authorName: tweet?.author.name || tweet?.author.screenName,
          text: tweet?.text,
          tweetId: tweet?.id,
          extension: 'wav',
          index,
          total: videos.length
        })
      );
    } catch (caught) {
      audioError = caught instanceof Error ? caught.message : 'Could not extract audio from this video.';
    } finally {
      audioBusy = null;
    }
  }
</script>

<svelte:head>
  <title>Video Downloader · Sedara</title>
  <meta name="description" content="List and download every MP4 quality variant from an X or Bluesky video." />
</svelte:head>

<ToolHeader
  title="Video Downloader"
  description="Every MP4 variant from X or Bluesky, sorted by bitrate with the resolution parsed from the media metadata and file sizes fetched or read from the post. Pick the quality you need — each download streams through the proxy. You can also extract the audio track to WAV entirely in your browser."
  icon="video"
  eyebrow="Media"
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      {loading}
      submitLabel="Get videos"
      examples={['https://x.com/SpaceX/status/1732824684683784516', 'https://bsky.app/profile/bsky.app/post/3n4pwhcnzok2b']}
      hint="X HLS playlists are ignored; only direct video/mp4 variants are listed. Bluesky videos resolve to the author's PDS blob."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if tweet}
    <TweetPreview {tweet} />

    {#if audioError}
      <Alert message={audioError} />
    {/if}

    {#if videos.length === 0}
      <Alert
        type="info"
        message="This tweet has no video attachments. Animated GIFs live in the GIF downloader."
      />
    {:else}
      {#each videos as video, index (video.id)}
        <article class="card overflow-hidden">
          <div class="grid gap-5 p-4 sm:p-5 lg:grid-cols-[240px_minmax(0,1fr)]">
            <div class="space-y-3">
              <div class="relative overflow-hidden rounded-xl border border-ink-700 bg-black">
                {#if video.thumbnailUrl}
                  <img
                    src={inlineMediaSrc(video.thumbnailUrl)}
                    alt="Video thumbnail"
                    class="aspect-video w-full object-cover"
                    loading="lazy"
                  />
                {:else}
                  <div class="grid aspect-video place-items-center text-mist-500">
                    <Icon name="video" size={28} />
                  </div>
                {/if}
                <span class="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] text-white">
                  {formatDuration(video.duration)}
                </span>
              </div>

              {#if video.best}
                <div class="space-y-2">
                  <DownloadButton
                    url={video.best.url}
                    filename={filenameFor(index)}
                    label="Best quality"
                    variant="primary"
                    small={false}
                    meta={variantMeta(video.best)}
                  />
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm w-full"
                    onclick={() => extractAudio(video, video.best!, index)}
                    disabled={audioBusy !== null}
                  >
                    {#if audioBusy === video.id}<Spinner size={14} />{/if}
                    {audioBusy === video.id ? 'Extracting…' : 'Extract Audio (.wav)'}
                  </button>
                </div>
              {/if}
            </div>

            <div class="min-w-0 space-y-4">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-base font-semibold text-white">Video {index + 1}</h2>
                {#if video.width && video.height}
                  <span class="chip">{video.width}×{video.height}</span>
                {/if}
                <span class="chip">{video.variants.length} MP4 variant{video.variants.length === 1 ? '' : 's'}</span>
              </div>

              <div class="space-y-2">
                {#each video.variants as variant, variantIndex (variant.url)}
                  <div class="table-row">
                    <div class="flex min-w-0 items-center gap-3">
                      <span class="badge-brand">{variant.label}</span>
                      <div class="min-w-0 text-xs text-mist-400">
                        <span class="font-mono text-mist-200">
                          {variant.resolution
                            ? `${variant.resolution.width}×${variant.resolution.height}`
                            : 'resolution unknown'}
                        </span>
                        {#if variant.sizeBytes}
                          <span class="mx-1.5">·</span>
                          <span
                            class="font-mono text-mist-200"
                            title={variant.sizeEstimated
                              ? 'Estimated from bitrate × duration'
                              : 'Exact file size from the CDN'}
                          >
                            {variant.sizeEstimated ? '~' : ''}{formatBytes(variant.sizeBytes)}
                          </span>
                        {/if}
                        <span class="mx-1.5">·</span>
                        {formatBitrate(variant.bitrate)}
                        {#if variantIndex === 0}
                          <span class="ml-1.5 text-aqua-300">best</span>
                        {/if}
                      </div>
                    </div>

                    <DownloadButton
                      url={variant.url}
                      filename={filenameFor(index)}
                      label="Download"
                    />
                  </div>
                {/each}
              </div>

              {#if video.best}
                <details class="group">
                  <summary class="cursor-pointer text-xs font-medium text-mist-500 select-none hover:text-mist-300">
                    Preview stream
                  </summary>
                  <!-- svelte-ignore a11y_media_has_caption -->
                  <video
                    class="mt-2 w-full rounded-xl border border-ink-700 bg-black"
                    controls
                    preload="none"
                    playsinline
                    poster={video.thumbnailUrl ? inlineMediaSrc(video.thumbnailUrl) : undefined}
                    src={inlineMediaSrc(video.best.url)}
                  ></video>
                </details>
              {/if}
            </div>
          </div>
        </article>
      {/each}
    {/if}
  {/if}
</div>
