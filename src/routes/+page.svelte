<script lang="ts">
  import Icon from '#lib/components/Icon.svelte';
  import { tools } from '#lib/tools';

  const stats = [
    { value: `${tools.length}`, label: 'focused tools' },
    { value: '0', label: 'API keys needed' },
    { value: '0 MB', label: 'buffered in memory' }
  ];

  const principles = [
    {
      icon: 'zap' as const,
      title: 'Zero server cost',
      body: 'Built for Cloudflare Workers with adapter-cloudflare. The same Web Fetch and Streams code runs on adapter-node when you self-host.'
    },
    {
      icon: 'lock' as const,
      title: 'No API keys',
      body: 'Metadata comes from FxTwitter and the public Bluesky API. No X developer account, no Bluesky login, no OAuth dance.'
    },
    {
      icon: 'shield' as const,
      title: 'Narrow by design',
      body: 'The proxy only reaches official X and Bluesky media hosts, validates every redirect, and pipes bytes straight through.'
    }
  ];
</script>

<svelte:head>
  <title>Sedara — download and remix X & Bluesky media</title>
  <meta
    name="description"
    content="Open-source toolkit for X and Bluesky: original photos, every video quality, true GIFs, full-size avatars, profile media grids, batch downloads, post screenshots, affiliate badges, link cleaning, metadata stripping, character counting and Unicode fonts."
  />
</svelte:head>

<section
  class="relative overflow-hidden rounded-3xl border border-ink-700/70 bg-ink-900/60 px-6 py-12 sm:px-10 sm:py-16"
>
  <div class="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-brand-600/20 blur-3xl"></div>
  <div class="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-aqua-500/10 blur-3xl"></div>

  <div class="relative max-w-3xl space-y-6">
    <a
      class="chip transition hover:border-brand-500/50 hover:text-white"
      href="https://github.com/M5Devs/Sedara"
      target="_blank"
      rel="noreferrer"
    >
      <Icon name="github" size={13} />
      Open source · AGPLv3
    </a>

    <h1 class="text-4xl leading-[1.06] font-bold tracking-tight text-white sm:text-6xl">
      Everything you need to <span class="gradient-text">grab it from X & Bluesky</span>.
    </h1>

    <p class="max-w-2xl text-base leading-relaxed text-mist-300 sm:text-lg">
      Original photos, every video quality, true GIFs, full-size avatars, profile media grids, batch
      downloads, post screenshots and privacy tools. No X or Bluesky API keys, no server bill, and no file ever stored.
    </p>

    <div class="flex flex-wrap gap-3">
      <a class="btn btn-primary" href="/photo">
        Start with photos
        <Icon name="arrow" size={16} />
      </a>
      <a class="btn btn-secondary" href="/tweet-to-image">Make a post image</a>
    </div>

    <dl class="grid max-w-lg grid-cols-3 gap-4 pt-4">
      {#each stats as stat}
        <div>
          <dt class="text-2xl font-bold text-white sm:text-3xl">{stat.value}</dt>
          <dd class="mt-0.5 text-[11px] tracking-wide text-mist-500 sm:text-xs">{stat.label}</dd>
        </div>
      {/each}
    </dl>
  </div>
</section>

<section class="mt-12 space-y-5">
  <div>
    <h2 class="text-2xl font-bold tracking-tight text-white">The toolkit</h2>
    <p class="mt-1 text-sm text-mist-400">
      Pick a tool, paste a link. Everything that can run in your browser does.
    </p>
  </div>

  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {#each tools as tool (tool.slug)}
      <a href={tool.href} class="card-interactive group flex flex-col gap-3 p-5">
        <div class="flex items-center justify-between">
          <span
            class="grid h-10 w-10 place-items-center rounded-xl border border-ink-700 bg-ink-900 text-brand-300"
          >
            <Icon name={tool.icon} size={19} />
          </span>
          <Icon
            name="arrow"
            size={16}
            class="text-mist-500 transition group-hover:translate-x-0.5 group-hover:text-brand-300"
          />
        </div>

        <div class="space-y-1">
          <h3 class="font-semibold text-white">{tool.title}</h3>
          <p class="text-sm leading-relaxed text-mist-400">{tool.description}</p>
        </div>

        <div class="mt-auto flex flex-wrap gap-2 pt-1">
          {#if tool.clientOnly}
            <span class="badge-aqua">Runs in your browser</span>
          {/if}
          {#if tool.badge}
            <span class="badge-muted">{tool.badge}</span>
          {/if}
        </div>
      </a>
    {/each}
  </div>
</section>

<section class="mt-12 space-y-5">
  <div>
    <h2 class="text-2xl font-bold tracking-tight text-white">Built to stay free</h2>
    <p class="mt-1 text-sm text-mist-400">
      Sedara is a thin layer over public endpoints and your own browser.
    </p>
  </div>

  <div class="grid gap-4 md:grid-cols-3">
    {#each principles as principle}
      <div class="card p-5">
        <span
          class="grid h-9 w-9 place-items-center rounded-lg border border-ink-700 bg-ink-900 text-aqua-300"
        >
          <Icon name={principle.icon} size={17} />
        </span>
        <h3 class="mt-3 font-semibold text-white">{principle.title}</h3>
        <p class="mt-1 text-sm leading-relaxed text-mist-400">{principle.body}</p>
      </div>
    {/each}
  </div>
</section>

<section class="mt-12 card p-6 sm:p-8">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="max-w-2xl space-y-1">
      <h2 class="text-xl font-bold text-white">How it works</h2>
      <p class="text-sm leading-relaxed text-mist-400">
        Paste an X or Bluesky post/profile URL → Sedara asks FxTwitter or the public Bluesky API for
        metadata → you pick a file → the streaming proxy sends it straight to your device.
      </p>
    </div>
    <div class="flex items-center gap-2 text-xs text-mist-500">
      <span class="chip">1 · Paste</span>
      <Icon name="arrow" size={14} />
      <span class="chip">2 · Pick</span>
      <Icon name="arrow" size={14} />
      <span class="chip">3 · Download</span>
    </div>
  </div>
</section>
