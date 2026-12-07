<script lang="ts">
  import CopyButton from '#lib/components/CopyButton.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import { FONT_CATEGORIES, FONT_STYLES } from '#lib/client/fonts';
  import type { FontCategoryFilter } from '#lib/client/fonts';

  const PAGE_SIZE = 16;
  const DEFAULT_TEXT = 'Sedara 2026';
  const EMPTY_PREVIEW = 'Too5';

  let text = $state(DEFAULT_TEXT);
  let category = $state<FontCategoryFilter>('all');
  let visible = $state(PAGE_SIZE);

  const previewText = $derived(text.trim() ? text : EMPTY_PREVIEW);

  const filteredStyles = $derived(
    category === 'all'
      ? FONT_STYLES
      : FONT_STYLES.filter((style) => style.category === category)
  );

  const shownStyles = $derived(filteredStyles.slice(0, visible));

  const results = $derived(
    shownStyles.map((style) => ({ ...style, output: style.apply(previewText) }))
  );

  const hasMore = $derived(shownStyles.length < filteredStyles.length);

  function countFor(id: FontCategoryFilter): number {
    return id === 'all'
      ? FONT_STYLES.length
      : FONT_STYLES.filter((style) => style.category === id).length;
  }

  function selectCategory(next: FontCategoryFilter) {
    category = next;
    visible = PAGE_SIZE;
  }

  function loadMore() {
    visible = Math.min(visible + PAGE_SIZE, filteredStyles.length);
  }
</script>

<svelte:head>
  <title>Font Generator · Sedara</title>
  <meta
    name="description"
    content="Turn plain text into 50 deduplicated Unicode styles: bold, italic, script, fraktur, boxed, effects and decorative wrappers."
  />
</svelte:head>

<ToolHeader
  title="Font Generator"
  description="Fifty deduplicated Unicode alphabets across classic, boxed, effects and decorative categories. Filter the collection, load more 16 at a time, and copy any style with one click — everything runs locally."
  icon="text"
  eyebrow="Create"
  clientOnly
/>

<div class="mt-8 space-y-6">
  <div class="card space-y-3 p-5">
    <label class="label" for="font-input">Your text</label>
    <textarea
      id="font-input"
      bind:value={text}
      class="textarea min-h-28 text-[15px]"
      placeholder="Type something…"
    ></textarea>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap gap-2">
        {#each ['Too5', 'Sedara 2026', 'gm 🌅', 'follow for more', '𝕏 is a place'] as example}
          <button
            type="button"
            class="chip transition hover:border-brand-500/50 hover:text-white"
            onclick={() => (text = example)}
          >
            {example}
          </button>
        {/each}
      </div>

      {#if text}
        <button
          type="button"
          class="text-xs font-medium text-mist-500 transition hover:text-mist-200"
          onclick={() => (text = '')}
        >
          Clear
        </button>
      {/if}
    </div>

    {#if !text.trim()}
      <p class="text-[11px] text-mist-500">
        Empty input previews <span class="text-mist-300">Too5</span>.
      </p>
    {/if}
  </div>

  <div class="space-y-3">
    <div class="flex flex-wrap gap-2" role="group" aria-label="Filter styles by category">
      {#each FONT_CATEGORIES as option}
        <button
          type="button"
          class="chip transition {category === option.id
            ? 'border-brand-500/60 bg-brand-500/10 text-white'
            : 'hover:border-brand-500/40 hover:text-white'}"
          aria-pressed={category === option.id}
          onclick={() => selectCategory(option.id)}
        >
          {option.name}
          <span class="ml-1.5 font-mono text-[10px] text-mist-500">{countFor(option.id)}</span>
        </button>
      {/each}
    </div>

    <p class="text-[11px] text-mist-500">
      Choose a category, then reveal the rest of the collection 16 styles at a time.
    </p>
  </div>

  <div class="grid gap-3 sm:grid-cols-2">
    {#each results as style (style.id)}
      <div class="card flex flex-col gap-3 p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <span class="label block truncate">{style.name}</span>
            <span class="mt-0.5 block text-[10px] tracking-wide text-mist-500 uppercase">
              {style.category}
            </span>
          </div>
          <CopyButton text={style.output} label="Copy" copiedLabel="Copied!" />
        </div>
        <p class="min-h-8 text-lg leading-relaxed break-words text-white">
          {style.output || '—'}
        </p>
      </div>
    {/each}
  </div>

  <div class="flex flex-col items-center gap-3">
    <p class="text-xs text-mist-500">
      Showing {shownStyles.length} of {filteredStyles.length} styles
    </p>
    {#if hasMore}
      <button type="button" class="btn btn-secondary" onclick={loadMore}>
        Load More Styles
      </button>
    {/if}
  </div>

  <p class="text-[11px] leading-relaxed text-mist-500">
    Unicode does not define every glyph in every alphabet, so a few characters fall back to their
    plain form. Some effects add combining marks after each character, which may render differently
    in different apps. Keycap Digits only changes 0–9.
  </p>
</div>
