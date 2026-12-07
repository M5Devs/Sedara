<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import Segmented from '#lib/components/Segmented.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import AuthorBadges from '#lib/components/AuthorBadges.svelte';
  import { loadTweet } from '#lib/client/api';
  import {
    AFFILIATE_OPTIONS,
    VERIFICATION_OPTIONS,
    resolveSquareAvatar,
    type AffiliateChoice,
    type VerificationChoice
  } from '#lib/client/badges';
  import {
    buildFilename,
    formatCount,
    formatDuration,
    formatTimestamp,
    inlineMediaSrc
  } from '#lib/client/download';
  import { tokenizeTweetText } from '#lib/client/text';
  import { GRADIENTS, TWEET_THEMES, getGradient, getTheme } from '#lib/client/themes';
  import type { MediaPhoto, MediaVideo, Tweet } from '#lib/types';

  let input = $state('');
  let loading = $state(false);
  let error = $state('');
  let tweet = $state<Tweet | null>(null);

  let themeId = $state<'light' | 'dim' | 'dark'>('dim');
  let gradientId = $state('aurora');
  let imageFit = $state<'full' | 'crop'>('full');
  let watermark = $state(true);
  let showQuote = $state(true);
  let verificationChoice = $state<VerificationChoice>('auto');
  let affiliateChoice = $state<AffiliateChoice>('auto');
  let customAffiliateUrl = $state('');

  let exporting = $state(false);
  let exportError = $state('');

  let exportEl = $state<HTMLDivElement>();

  const theme = $derived(getTheme(themeId));
  const gradient = $derived(getGradient(gradientId));
  const quote = $derived(tweet?.quote ?? null);
  const quoteMedia = $derived(quote?.media.all[0] ?? null);
  const squareAvatar = $derived(tweet ? resolveSquareAvatar(tweet.author, verificationChoice) : false);
  const mediaItems = $derived(tweet?.media.all.slice(0, 4) ?? []);
  const textTokens = $derived(tweet ? tokenizeTweetText(tweet.text) : []);
  const extraMedia = $derived(Math.max(0, (tweet?.media.all.length ?? 0) - 4));
  const canvasStyle = $derived(
    gradient.id === 'none'
      ? `background-color:${theme.surface};`
      : `background-image:${gradient.css};`
  );

  function mediaSource(item: MediaPhoto | MediaVideo): string {
    return item.kind === 'photo' ? item.originalUrl : (item.thumbnailUrl ?? '');
  }

  function mediaAlt(item: MediaPhoto | MediaVideo): string {
    return item.kind === 'photo' ? (item.altText ?? '') : '';
  }

  async function run() {
    loading = true;
    error = '';
    try {
      tweet = await loadTweet(input);
      showQuote = true;
    } catch (caught) {
      tweet = null;
      error = caught instanceof Error ? caught.message : 'Something went wrong.';
    } finally {
      loading = false;
    }
  }

  function clear() {
    tweet = null;
    input = '';
    error = '';
    exportError = '';
    showQuote = true;
    verificationChoice = 'auto';
    affiliateChoice = 'auto';
    customAffiliateUrl = '';
  }

  async function exportPng() {
    if (!exportEl || !tweet || exporting) return;

    exporting = true;
    exportError = '';

    try {
      const { toPng } = await import('html-to-image');
      await document.fonts?.ready;
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

      const dataUrl = await toPng(exportEl, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: gradient.id === 'none' ? theme.surface : undefined
      });

      const anchor = document.createElement('a');
      anchor.href = dataUrl;
      anchor.download = buildFilename(['sedara', tweet.id], 'png');
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (caught) {
      exportError = caught instanceof Error ? caught.message : 'Could not render the image.';
    } finally {
      exporting = false;
    }
  }
</script>

<svelte:head>
  <title>Tweet to Image · Sedara</title>
  <meta name="description" content="Render a tweet as a crisp PNG with light, dark and dim themes." />
</svelte:head>

<ToolHeader
  title="Tweet to Image"
  description="Turn a tweet into a share-ready PNG. Pick a theme and a gradient backdrop, then export at 2× resolution. Rendering happens entirely in your browser with html-to-image — the tweet never leaves your device."
  icon="image"
  eyebrow="Create"
  clientOnly
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      {loading}
      submitLabel="Load tweet"
      examples={['https://x.com/SpaceX/status/1732824684683784516']}
      hint="Photos are loaded through the Sedara proxy so the canvas stays untainted."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if tweet}
    <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div class="min-w-0 space-y-6">
        <div class="card space-y-5 p-5">
          <div class="flex flex-wrap items-end justify-between gap-5">
            <div class="space-y-2">
              <p class="label">Theme</p>
              <div class="flex flex-wrap gap-2">
                {#each TWEET_THEMES as option (option.id)}
                  <button
                    type="button"
                    class="rounded-xl border px-3 py-1.5 text-xs font-semibold transition {themeId ===
                    option.id
                      ? 'ring-2 ring-brand-500/60'
                      : 'hover:brightness-110'}"
                    style="background:{option.surface}; color:{option.text}; border-color:{option.border};"
                    aria-pressed={themeId === option.id}
                    onclick={() => (themeId = option.id)}
                  >
                    {option.name}
                  </button>
                {/each}
              </div>
            </div>

            <div class="space-y-2">
              <p class="label">Backdrop</p>
              <div class="flex flex-wrap gap-2">
                {#each GRADIENTS as option (option.id)}
                  <button
                    type="button"
                    class="h-8 w-8 rounded-full border transition {gradientId === option.id
                      ? 'ring-2 ring-brand-400 ring-offset-2 ring-offset-ink-850'
                      : 'border-ink-600 hover:scale-105'}"
                    style="background:{option.id === 'none'
                      ? theme.surface
                      : option.css};"
                    title={option.name}
                    aria-label={option.name}
                    aria-pressed={gradientId === option.id}
                    onclick={() => (gradientId = option.id)}
                  ></button>
                {/each}
              </div>
            </div>

            <div class="space-y-2">
              <Segmented
                label="Image fit"
                bind:value={imageFit}
                options={[
                  { value: 'full', label: 'Full' },
                  { value: 'crop', label: 'Cropped' }
                ]}
              />
            </div>

            <label class="flex cursor-pointer items-center gap-2 text-xs text-mist-300">
              <input type="checkbox" bind:checked={watermark} class="h-4 w-4 accent-brand-500" />
              Watermark
            </label>

            {#if tweet.quote}
              <label class="flex cursor-pointer items-center gap-2 text-xs text-mist-300">
                <input type="checkbox" bind:checked={showQuote} class="h-4 w-4 accent-brand-500" />
                Quote tweet
              </label>
            {/if}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" class="btn btn-primary" onclick={exportPng} disabled={exporting}>
              {#if exporting}<Spinner size={15} />{/if}
              {exporting ? 'Rendering…' : 'Download PNG'}
            </button>
            <button type="button" class="btn btn-secondary" onclick={clear}>Clear</button>
            <span class="text-xs text-mist-500">Exports at 1280px wide (2× of 640).</span>
          </div>

          {#if exportError}
            <Alert message={exportError} />
          {/if}
        </div>

      <div class="overflow-x-auto pb-2">
        <div
          bind:this={exportEl}
          class="inline-block w-[640px] rounded-3xl p-8"
          style={canvasStyle}
        >
          <article
            class="overflow-hidden rounded-2xl"
            style="background:{theme.surface}; color:{theme.text}; border:1px solid {theme.border}; box-shadow:0 24px 60px -24px rgba(0,0,0,0.6);"
          >
            <div class="p-7">
              <div class="flex items-start gap-3">
                <img
                  src={inlineMediaSrc(tweet.author.avatarUrl)}
                  alt=""
                  class="h-12 w-12 object-cover"
                  class:rounded-md={squareAvatar}
                  class:rounded-full={!squareAvatar}
                  style="border:1px solid {theme.border};"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="truncate text-[15px] font-bold" style="color:{theme.text};">
                      {tweet.author.name}
                    </span>
                    <AuthorBadges
                      author={tweet.author}
                      size={15}
                      verification={verificationChoice}
                      affiliate={affiliateChoice}
                      affiliateUrl={customAffiliateUrl}
                    />
                  </div>
                  <div class="text-[13px]" style="color:{theme.textMuted};">
                    @{tweet.author.screenName}
                  </div>
                </div>
                <svg
                  viewBox="0 0 24 24"
                  class="mt-0.5 h-5 w-5 shrink-0"
                  fill="currentColor"
                  style="color:{theme.text};"
                  aria-hidden="true"
                >
                  <path
                    d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
                  />
                </svg>
              </div>

              <p
                class="mt-4 text-[19px] leading-[1.45] break-words whitespace-pre-wrap"
                style="color:{theme.text};"
              >{#each textTokens as token, index (index)}{#if token.type === 'text'}{token.value}{:else}<span style="color:#1d9bf0;">{token.value}</span>{/if}{/each}</p>

              {#if quote && showQuote}
                <div
                  class="mt-4 overflow-hidden rounded-2xl"
                  style="border:1px solid {theme.border}; background:{theme.surfaceMuted};"
                >
                  <div class="p-4">
                    <div class="flex items-center gap-2">
                      {#if quote.author.avatarUrl}
                        <img
                          src={inlineMediaSrc(quote.author.avatarUrl)}
                          alt=""
                          class="h-6 w-6 object-cover"
                          class:rounded-md={quote.author.squareAvatar}
                          class:rounded-full={!quote.author.squareAvatar}
                        />
                      {/if}
                      <span class="truncate text-[13px] font-bold" style="color:{theme.text};">
                        {quote.author.name}
                      </span>
                      <AuthorBadges author={quote.author} size={13} />
                      <span class="truncate text-[12px]" style="color:{theme.textMuted};">
                        @{quote.author.screenName}
                      </span>
                    </div>

                    <p
                      class="mt-2 line-clamp-4 text-[14px] leading-snug break-words whitespace-pre-wrap"
                      style="color:{theme.text};"
                    >
                      {quote.text}
                    </p>

                    {#if quoteMedia && mediaSource(quoteMedia)}
                      <img
                        src={inlineMediaSrc(mediaSource(quoteMedia))}
                        alt={mediaAlt(quoteMedia)}
                        class="mt-3 w-full rounded-xl {imageFit === 'full'
                          ? 'h-auto object-contain'
                          : 'max-h-48 object-cover'}"
                        style="border:1px solid {theme.border};"
                      />
                    {/if}
                  </div>
                </div>
              {/if}

              {#if mediaItems.length > 0}
                <div
                  class="mt-4 grid gap-1 overflow-hidden rounded-2xl"
                  style="border:1px solid {theme.border}; grid-template-columns:{mediaItems.length === 1
                    ? '1fr'
                    : '1fr 1fr'};"
                >
                  {#each mediaItems as item, index (`${item.kind}-${index}`)}
                    <div
                      class="relative"
                      style="background:{theme.surfaceMuted};{mediaItems.length === 3 && index === 0
                        ? 'grid-column: span 2;'
                        : ''}"
                    >
                      <img
                        src={inlineMediaSrc(mediaSource(item))}
                        alt={mediaAlt(item)}
                        class={imageFit === 'full'
                          ? mediaItems.length === 1
                            ? 'block h-auto w-full'
                            : mediaItems.length === 3 && index === 0
                              ? 'aspect-[2/1] w-full object-contain'
                              : 'aspect-square w-full object-contain'
                          : mediaItems.length === 1
                            ? 'aspect-[16/10] w-full object-cover'
                            : mediaItems.length === 3 && index === 0
                              ? 'aspect-[2/1] w-full object-cover'
                              : 'aspect-square w-full object-cover'}
                      />

                      {#if item.kind === 'video'}
                        <div class="pointer-events-none absolute inset-0 grid place-items-center">
                          <span
                            class="grid h-12 w-12 place-items-center rounded-full bg-black/60 pl-0.5 text-[18px] leading-none text-white shadow-lg backdrop-blur-[2px]"
                            aria-hidden="true"
                          >
                            ▶
                          </span>
                        </div>
                        {#if item.duration}
                          <span
                            class="absolute right-2 bottom-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                          >
                            {formatDuration(item.duration)}
                          </span>
                        {/if}
                      {:else if item.kind === 'gif'}
                        <span
                          class="absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white"
                        >
                          GIF
                        </span>
                      {/if}

                      {#if index === 3 && extraMedia > 0}
                        <div
                          class="absolute inset-0 grid place-items-center text-2xl font-bold text-white"
                          style="background:rgba(0,0,0,0.55);"
                        >
                          +{extraMedia}
                        </div>
                      {/if}
                    </div>
                  {/each}
                </div>
              {/if}

              <div class="mt-4 text-[13px]" style="color:{theme.textMuted};">
                {formatTimestamp(tweet.createdAtTimestamp)}
                {#if tweet.stats.views !== null}
                  <span> · </span>
                  <span>{formatCount(tweet.stats.views)} views</span>
                {/if}
              </div>

              <div
                class="mt-4 flex gap-6 border-t pt-4 text-[13px]"
                style="border-color:{theme.border}; color:{theme.textMuted};"
              >
                <span><strong style="color:{theme.text};">{formatCount(tweet.stats.replies)}</strong> replies</span>
                <span><strong style="color:{theme.text};">{formatCount(tweet.stats.retweets)}</strong> reposts</span>
                <span><strong style="color:{theme.text};">{formatCount(tweet.stats.likes)}</strong> likes</span>
              </div>

              {#if watermark}
                <div class="mt-4 text-[11px]" style="color:{theme.textMuted}; opacity:0.75;">
                  made with sedara
                </div>
              {/if}
            </div>
          </article>
        </div>
      </div>
      </div>

      <aside class="space-y-4" aria-label="Badge overrides">
        <div class="card space-y-5 p-5">
          <div>
            <p class="label">Badge overrides</p>
            <p class="mt-2 text-xs leading-relaxed text-mist-500">
              FxTwitter exposes verification but usually omits affiliate badges. Auto follows the
              API; overrides only affect this export.
            </p>
          </div>

          <div class="space-y-2">
            <p class="label">Verification badge</p>
            <Segmented bind:value={verificationChoice} options={VERIFICATION_OPTIONS} />
          </div>

          <div class="space-y-2">
            <p class="label">Affiliate badge</p>
            <Segmented bind:value={affiliateChoice} options={AFFILIATE_OPTIONS} />

            {#if affiliateChoice === 'custom'}
              <div class="space-y-2 pt-1">
                <input
                  class="input py-2 text-xs"
                  type="url"
                  bind:value={customAffiliateUrl}
                  placeholder="https://pbs.twimg.com/..."
                  aria-label="Custom affiliate badge URL"
                />
                <p class="text-[11px] leading-relaxed text-mist-500">
                  Custom images load directly; use a CORS-enabled URL for PNG export.
                </p>
              </div>
            {/if}
          </div>

          <div class="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
            <p class="label">Live API</p>
            <p class="mt-1 text-xs text-mist-300">
              Verification:
              <span class="font-semibold text-white">{tweet.author.verification ?? 'none'}</span>
            </p>
            <p class="mt-1 text-xs text-mist-300">
              Affiliate:
              <span class="font-semibold text-white"
                >{tweet.author.affiliation?.badgeUrl ? 'available' : 'not provided'}</span
              >
            </p>
          </div>
        </div>
      </aside>
    </div>
  {/if}
</div>
