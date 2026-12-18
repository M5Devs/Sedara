<script lang="ts">
  import { page } from '$app/state';
  import { GROUP_LABELS, tools, type ToolGroup } from '#lib/tools';
  import Icon from './Icon.svelte';

  let {
    open = false,
    onclose = () => {}
  }: { open?: boolean; onclose?: () => void } = $props();

  const groups: ToolGroup[] = ['media', 'content', 'privacy', 'optional'];

  const grouped = $derived(
    groups.map((group) => ({ group, items: tools.filter((tool) => tool.group === group) }))
  );

  const current = $derived(page.url.pathname);

  function isActive(href: string): boolean {
    return current === href || current.startsWith(`${href}/`);
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && open) onclose();
  }}
/>

<aside
  class="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-ink-700/70 bg-ink-900/95 backdrop-blur-xl transition-transform duration-300 lg:static lg:translate-x-0 {open
    ? 'translate-x-0'
    : '-translate-x-full'}"
  aria-label="Main navigation"
>
  <a href="/" class="flex items-center gap-3 px-5 py-5" onclick={onclose}>
    <span
      class="grid h-10 w-10 place-items-center rounded-xl text-white shadow-lg shadow-brand-600/30"
      style="background-image: linear-gradient(135deg, #7c3aed, #06b6d4);"
    >
      <Icon name="sparkles" size={20} />
    </span>
    <span class="min-w-0">
      <span class="block text-lg font-bold tracking-tight text-white">Sedara</span>
      <span class="block text-[11px] font-medium tracking-wide text-mist-500">X & Bluesky toolkit</span>
    </span>
  </a>

  <nav class="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
    {#each grouped as { group, items } (group)}
      <div class="space-y-1">
        <p class="px-3 pb-1 text-[10px] font-semibold tracking-[0.18em] text-mist-500 uppercase">
          {GROUP_LABELS[group]}
        </p>

        {#each items as tool (tool.slug)}
          <a
            href={tool.href}
            onclick={onclose}
            aria-current={isActive(tool.href) ? 'page' : undefined}
            class="group relative flex items-center gap-3 rounded-xl px-3 py-2 transition {isActive(
              tool.href
            )
              ? 'bg-ink-800 text-white'
              : 'text-mist-400 hover:bg-ink-850 hover:text-white'}"
          >
            {#if isActive(tool.href)}
              <span
                class="absolute inset-y-2 left-0 w-0.5 rounded-full"
                style="background-image: linear-gradient(#8b5cf6, #22d3ee);"
              ></span>
            {/if}

            <span
              class="grid h-8 w-8 shrink-0 place-items-center rounded-lg border bg-ink-900 transition {isActive(
                tool.href
              )
                ? 'border-brand-500/40 text-brand-300'
                : 'border-ink-700 text-mist-400 group-hover:text-brand-300'}"
            >
              <Icon name={tool.icon} size={16} />
            </span>

            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{tool.title}</span>
              <span class="block truncate text-[11px] text-mist-500">{tool.short}</span>
            </span>

            {#if tool.clientOnly}
              <span class="badge-aqua">JS</span>
            {/if}
          </a>
        {/each}
      </div>
    {/each}
  </nav>

  <div class="border-t border-ink-700/70 p-4">
    <div class="rounded-xl border border-ink-700 bg-ink-850 p-3">
      <div class="flex items-center gap-2 text-xs font-semibold text-mist-200">
        <Icon name="shield" size={14} />
        Zero server cost
      </div>
      <p class="mt-1 text-[11px] leading-relaxed text-mist-500">
        Cloudflare Workers ready. No X or Bluesky API keys. Media is streamed, never buffered.
      </p>
    </div>
    <div
      class="mt-3 flex items-center justify-center gap-1.5 text-[10px] tracking-wide text-mist-500"
    >
      <span>AGPL-3.0</span>
      <span aria-hidden="true">·</span>
      <a
        class="inline-flex items-center gap-1 transition hover:text-mist-200"
        href="https://github.com/M5Devs/Sedara"
        target="_blank"
        rel="noreferrer"
      >
        <Icon name="github" size={12} />
        M5Devs/Sedara
      </a>
    </div>
  </div>
</aside>
