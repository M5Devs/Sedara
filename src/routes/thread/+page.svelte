<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import AuthorBadges from '#lib/components/AuthorBadges.svelte';
  import DownloadButton from '#lib/components/DownloadButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import { loadThread } from '#lib/client/api';
  import {
    buildFilename,
    copyText,
    downloadBlob,
    formatTimestamp,
    inlineMediaSrc
  } from '#lib/client/download';
  import { threadToMarkdown, threadToText } from '#lib/client/thread';
  import type { Thread } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let thread = $state<Thread | null>(null);
  let copied = $state(false);
  let exportError = $state('');
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const tweets = $derived(thread?.tweets ?? []);
  const first = $derived(tweets[0] ?? null);
  const filename = $derived(
    first ? buildFilename(['sedara', 'thread', first.author.screenName, first.id], 'md') : 'sedara-thread.md'
  );

  async function run() {
    loading = true;
    error = '';
    exportError = '';
    copied = false;
    try {
      thread = await loadThread(input);
    } catch (caught) {
      thread = null;
      error = caught instanceof Error ? caught.message : 'Something went wrong.';
    } finally {
      loading = false;
    }
  }

  function downloadMarkdown() {
    if (!first) return;
    exportError = '';
    downloadBlob(
      new Blob([threadToMarkdown(tweets)], { type: 'text/markdown;charset=utf-8' }),
      filename
    );
  }

  function downloadText() {
    if (!first) return;
    exportError = '';
    downloadBlob(
      new Blob([threadToText(tweets)], { type: 'text/plain;charset=utf-8' }),
      filename.replace(/\.md$/, '.txt')
    );
  }

  async function copyMarkdown() {
    exportError = '';
    try {
      await copyText(threadToMarkdown(tweets));
      copied = true;
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copied = false;
      }, 1800);
    } catch {
      exportError = 'Could not copy the Markdown.';
    }
  }

  function printThread() {
    window.print();
  }

  function videoFilename(tweetId: string, index: number, extension = 'mp4'): string {
    return buildFilename(['sedara', tweetId, `video-${index + 1}`], extension);
  }
</script>

<svelte:head>
  <title>Thread Unroller · Sedara</title>
  <meta
    name="description"
    content="Paste the last tweet in an X thread to read it cleanly and export it as Markdown, text, or PDF."
  />
</svelte:head>

<div class="no-print">
  <ToolHeader
    title="Thread Unroller"
    description="Paste the last tweet in a thread. Sedara walks the reply chain backwards (up to 20 tweets), then gives you a clean reader with Markdown, text, and print-to-PDF exports."
    icon="thread"
    eyebrow="Content & Threads"
  />

  <div class="mt-8 space-y-6">
    <div class="card p-5 sm:p-6">
      <UrlForm
        bind:value={input}
        onsubmit={run}
        {loading}
        submitLabel="Unroll thread"
        examples={['https://x.com/statusisdown/status/2128389744270729709']}
        hint="Paste the last tweet in the thread. Works with x.com, twitter.com, fxtwitter.com, and bare numeric IDs."
      />
    </div>

    {#if error}
      <Alert message={error} />
    {/if}
  </div>
</div>

{#if thread}
  {#if tweets.length === 0}
    <div class="mt-8">
      <Alert type="info" message="No tweets were returned for that thread." />
    </div>
  {:else}
    <section class="mt-8 space-y-4">
      <div class="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-white">
            {tweets.length} post{tweets.length === 1 ? '' : 's'}
          </h2>
          <p class="text-xs text-mist-500">Reader view · exports run entirely in your browser.</p>
        </div>

        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn btn-secondary btn-sm" onclick={copyMarkdown}>
            <Icon name={copied ? 'check' : 'copy'} size={13} />
            {copied ? 'Copied!' : 'Copy Markdown'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" onclick={downloadMarkdown}>
            <Icon name="download" size={13} />
            Download .md
          </button>
          <button type="button" class="btn btn-secondary btn-sm" onclick={downloadText}>
            <Icon name="download" size={13} />
            Download .txt
          </button>
          <button type="button" class="btn btn-primary btn-sm" onclick={printThread}>
            <Icon name="text" size={13} />
            Save as PDF
          </button>
        </div>
      </div>

      {#if exportError}
        <div class="no-print"><Alert message={exportError} /></div>
      {/if}

      {#if thread.truncated}
        <div class="no-print">
          <Alert
            type="info"
            message="This thread is longer than 20 tweets. Sedara shows the 20 tweets closest to the one you pasted to stay within FxTwitter rate limits."
          />
        </div>
      {/if}

      {#if thread.incomplete}
        <div class="no-print">
          <Alert
            type="warning"
            message="One or more earlier tweets could not be loaded, so this reader may start mid-thread."
          />
        </div>
      {/if}

      <article class="print-thread card p-5 sm:p-7">
        <div class="flex items-center gap-3 border-b border-ink-700/70 pb-4">
          {#if first?.author.avatarUrl}
            <img
              src={inlineMediaSrc(first.author.avatarUrl)}
              alt=""
              class="h-12 w-12 shrink-0 object-cover ring-1 ring-ink-600"
              class:rounded-md={first.author.squareAvatar}
              class:rounded-full={!first.author.squareAvatar}
            />
          {/if}
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span class="font-semibold text-white">{first?.author.name}</span>
              {#if first}<AuthorBadges author={first.author} size={14} />{/if}
              <span class="text-sm text-mist-500">@{first?.author.screenName}</span>
            </div>
            <p class="text-xs text-mist-500">
              Thread · {tweets.length} post{tweets.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div class="mt-5">
          {#each tweets as tweet, index (tweet.id)}
            <div class="print-avoid-break relative border-l border-ink-700/70 pb-8 pl-5 last:pb-0">
              <span
                class="absolute top-1.5 -left-[5px] h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-ink-850"
              ></span>

              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mist-500">
                <span class="font-mono text-brand-300">{index + 1}/{tweets.length}</span>
                <span>·</span>
                <time>{formatTimestamp(tweet.createdAtTimestamp)}</time>
                <span>·</span>
                <a class="link" href={tweet.url} target="_blank" rel="noreferrer">View on X</a>
              </div>

              <p class="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-mist-100">
                {tweet.text || '(no text)'}
              </p>

              {#if tweet.quote}
                <blockquote class="mt-3 rounded-xl border border-ink-700 bg-ink-900/60 p-3 text-sm text-mist-300">
                  <p class="text-xs font-semibold text-mist-400">
                    Quoting @{tweet.quote.author.screenName}
                  </p>
                  <p class="mt-1 leading-relaxed whitespace-pre-wrap">{tweet.quote.text}</p>
                </blockquote>
              {/if}

              {#if tweet.media.photos.length > 0}
                <div class="mt-4 grid gap-3 {tweet.media.photos.length > 1 ? 'sm:grid-cols-2' : ''}">
                  {#each tweet.media.photos as photo, photoIndex (photo.originalUrl)}
                    <figure class="print-avoid-break overflow-hidden rounded-xl border border-ink-700 bg-ink-900">
                      <img
                        src={inlineMediaSrc(photo.originalUrl)}
                        alt={photo.altText ?? `Photo ${photoIndex + 1} from post ${index + 1}`}
                        class="w-full object-contain"
                        loading="lazy"
                      />
                      {#if photo.altText}
                        <figcaption class="p-3 text-xs leading-relaxed text-mist-400">
                          {photo.altText}
                        </figcaption>
                      {/if}
                    </figure>
                  {/each}
                </div>
              {/if}

              {#if tweet.media.videos.length + tweet.media.gifs.length > 0}
                <div class="mt-4 space-y-3">
                  {#each [...tweet.media.videos, ...tweet.media.gifs] as media, mediaIndex (media.id)}
                    <div class="print-avoid-break overflow-hidden rounded-xl border border-ink-700 bg-ink-900">
                      <!-- svelte-ignore a11y_media_has_caption -->
                      <video
                        class="w-full bg-black"
                        controls
                        playsinline
                        preload="metadata"
                        poster={media.thumbnailUrl ? inlineMediaSrc(media.thumbnailUrl) : undefined}
                        src={inlineMediaSrc(media.best?.url ?? media.url)}
                      ></video>
                      <div class="flex flex-wrap items-center justify-between gap-2 p-3">
                        <p class="text-xs text-mist-400">
                          {media.kind === 'gif' ? 'GIF loop' : 'Video'}
                          {#if media.best}· {media.best.label}{/if}
                        </p>
                        <DownloadButton
                          url={media.best?.url ?? media.url}
                          filename={videoFilename(tweet.id, mediaIndex)}
                          label="Download MP4"
                        />
                      </div>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </article>

      <p class="no-print text-xs leading-relaxed text-mist-500">
        Save as PDF opens your browser's print dialog. Choose “Save as PDF” and keep the default
        margins; Sedara's print stylesheet removes the navigation, forms, and buttons.
      </p>
    </section>
  {/if}
{/if}
