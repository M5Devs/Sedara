<script lang="ts">
  import Icon from './Icon.svelte';
  import type { IconName } from '#lib/tools';

  let {
    title,
    description,
    icon,
    eyebrow = '',
    badge = '',
    clientOnly = false
  }: {
    title: string;
    description: string;
    icon: IconName;
    eyebrow?: string;
    badge?: string;
    clientOnly?: boolean;
  } = $props();
</script>

<header class="space-y-5">
  <div class="flex flex-wrap items-center gap-2">
    <span class="grid h-11 w-11 place-items-center rounded-2xl border border-brand-500/30 bg-brand-500/10 text-brand-300">
      <Icon name={icon} size={22} />
    </span>
    {#if eyebrow}<span class="label">{eyebrow}</span>{/if}
    {#if badge}<span class="badge-muted">{badge}</span>{/if}
    {#if clientOnly}<span class="badge-aqua">Client-side</span>{/if}
  </div>

  <div class="space-y-2">
    <h1 class="text-3xl font-bold tracking-tight text-white sm:text-4xl">{title}</h1>
    <p class="max-w-2xl text-sm leading-relaxed text-mist-400 sm:text-base">{description}</p>
  </div>
</header>
