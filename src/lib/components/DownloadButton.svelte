<script lang="ts">
  import { downloadHref } from '#lib/client/download';
  import Icon from './Icon.svelte';

  let {
    url,
    filename,
    label = 'Download',
    variant = 'primary',
    small = true,
    meta = ''
  }: {
    url: string;
    filename?: string;
    label?: string;
    variant?: 'primary' | 'secondary' | 'ghost';
    small?: boolean;
    meta?: string;
  } = $props();
</script>

<a
  href={downloadHref(url, filename)}
  class="btn btn-{variant}"
  class:btn-sm={small}
  download
  rel="noopener"
>
  <Icon name="download" size={small ? 14 : 16} />
  {label}
  {#if meta}<span class="text-[11px] font-normal opacity-70">{meta}</span>{/if}
</a>
