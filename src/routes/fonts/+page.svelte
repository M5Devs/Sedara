<script lang="ts">
  import CopyButton from '#lib/components/CopyButton.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import { FONT_STYLES } from '#lib/client/fonts';

  let text = $state('Sedara — download anything from X');

  const results = $derived(FONT_STYLES.map((style) => ({ ...style, output: style.apply(text) })));
</script>

<svelte:head>
  <title>Font Generator · Sedara</title>
  <meta name="description" content="Turn plain text into bold, italic, script, fraktur, monospace and other Unicode styles." />
</svelte:head>

<ToolHeader
  title="Font Generator"
  description="Map plain text onto Unicode alphabets that render anywhere, from bold and script to fraktur and fullwidth. Everything runs locally, so what you type never leaves the page."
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
    <div class="flex flex-wrap gap-2">
      {#each ['Sedara', 'gm 🌅', 'follow for more', '𝕏 is a place'] as example}
        <button
          type="button"
          class="chip transition hover:border-brand-500/50 hover:text-white"
          onclick={() => (text = example)}
        >
          {example}
        </button>
      {/each}
    </div>
  </div>

  <div class="grid gap-3 sm:grid-cols-2">
    {#each results as style (style.id)}
      <div class="card flex flex-col gap-3 p-4">
        <div class="flex items-center justify-between gap-3">
          <span class="label">{style.name}</span>
          <CopyButton text={style.output} label="Copy" />
        </div>
        <p class="min-h-8 text-lg leading-relaxed break-words text-white">
          {style.output || '—'}
        </p>
      </div>
    {/each}
  </div>

  <p class="text-[11px] leading-relaxed text-mist-500">
    Unicode does not define every glyph in every alphabet, so a few characters fall back to their
    plain form (for example some script uppercase letters). Combining styles such as strikethrough
    add a mark after each character, which some apps may render differently.
  </p>
</div>
