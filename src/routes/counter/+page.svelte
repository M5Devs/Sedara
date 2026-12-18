<script lang="ts">
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import { countState, type CountLimit } from '#lib/client/counter';

  const LIMIT_OPTIONS: Array<{ value: CountLimit; label: string }> = [
    { value: 280, label: '280 · X post' },
    { value: 300, label: '300 · Bluesky post' },
    { value: 25_000, label: '25,000 · X premium' }
  ];

  let text = $state('');
  let limit = $state<CountLimit>(280);

  const counts = $derived(countState(text, limit));
  const percent = $derived(Math.min(100, Math.round((counts.length / limit) * 100)));
  const tone = $derived(
    counts.overLimit
      ? 'background-image: linear-gradient(90deg, #fb7185, #ef4444);'
      : counts.length > limit * 0.9
        ? 'background-image: linear-gradient(90deg, #fbbf24, #f97316);'
        : 'background-image: linear-gradient(90deg, #8b5cf6, #22d3ee);'
  );
</script>

<svelte:head>
  <title>Character Counter · Sedara</title>
  <meta name="description" content="Count characters the way X and Bluesky count them, including weighted emoji and 23-character URLs." />
</svelte:head>

<ToolHeader
  title="Character Counter"
  description="Count the way X and Bluesky count. Every URL is 23 characters regardless of length, CJK characters and emoji weigh two, and emoji sequences count once. Switch between the 280-character X limit, the 300-character Bluesky limit, and the 25,000-character X premium limit."
  icon="sparkles"
  eyebrow="Utilities"
  clientOnly
/>

<div class="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
  <div class="card space-y-4 p-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="inline-flex rounded-xl border border-ink-700 bg-ink-900 p-1">
        {#each LIMIT_OPTIONS as option (option.value)}
          <button
            type="button"
            class="rounded-lg px-3 py-1.5 text-xs font-semibold transition {limit === option.value
              ? 'bg-ink-700 text-white shadow'
              : 'text-mist-400 hover:text-white'}"
            aria-pressed={limit === option.value}
            onclick={() => (limit = option.value)}
          >
            {option.label}
          </button>
        {/each}
      </div>

      <button
        type="button"
        class="btn btn-ghost btn-sm"
        onclick={() => (text = '')}
        disabled={!text}
      >
        Clear
      </button>
    </div>

    <div class="relative">
      <textarea
        bind:value={text}
        class="textarea min-h-64 pb-10 text-[15px]"
        placeholder="Draft your post here…"
        aria-label="Post text"
      ></textarea>
      <div class="pointer-events-none absolute right-3 bottom-2.5 flex items-center gap-2 text-xs">
        <span class="font-mono {counts.overLimit ? 'text-rose-400' : 'text-mist-400'}">
          {counts.length.toLocaleString()} / {limit.toLocaleString()}
        </span>
      </div>
    </div>

    <div
      class="h-2 overflow-hidden rounded-full bg-ink-700"
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        class="h-full rounded-full transition-[width] duration-300"
        style="width: {percent}%; {tone}"
      ></div>
    </div>

    <div class="flex flex-wrap items-center gap-3 text-xs text-mist-400">
      <span class="chip">{counts.length.toLocaleString()} weighted</span>
      <span class="chip">{counts.urls} URL{counts.urls === 1 ? '' : 's'}</span>
      <span class="chip {counts.overLimit ? 'text-rose-400' : 'text-aqua-300'}">
        {counts.overLimit
          ? `${Math.abs(counts.remaining).toLocaleString()} over`
          : `${counts.remaining.toLocaleString()} left`}
      </span>
    </div>
  </div>

  <aside class="space-y-4">
    <div class="card p-5">
      <h2 class="text-sm font-semibold text-white">How X counts</h2>
      <ul class="mt-3 space-y-2 text-xs leading-relaxed text-mist-400">
        <li><span class="kbd">URL</span> — always 23 characters, no matter how long.</li>
        <li><span class="kbd">CJK</span> — Chinese, Japanese and Korean characters weigh 2.</li>
        <li><span class="kbd">Emoji</span> — each emoji sequence counts as 2, including flags and ZWJ families.</li>
        <li><span class="kbd">Text</span> — Latin letters, digits and punctuation count as 1.</li>
      </ul>
    </div>

    <div class="card p-5">
      <h2 class="text-sm font-semibold text-white">Try it</h2>
      <div class="mt-3 flex flex-wrap gap-2">
        {#each [
          'Ship it 🚀 https://github.com',
          '日本語のテキストは二文字として数えられます',
          '👨‍👩‍👧‍👦 family emoji counts as two'
        ] as example}
          <button
            type="button"
            class="chip text-left transition hover:border-brand-500/50 hover:text-white"
            onclick={() => (text = example)}
          >
            {example}
          </button>
        {/each}
      </div>
    </div>

    <p class="px-1 text-[11px] leading-relaxed text-mist-500">
      This is a close implementation of X's twitter-text weighting, not an official counter. Edge
      cases around unusual Unicode sequences can differ by a character.
    </p>
  </aside>
</div>
