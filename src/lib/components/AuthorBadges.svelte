<script lang="ts">
  import type { TweetAuthor } from '#lib/types';
  import { inlineMediaSrc } from '#lib/client/download';
  import VerifiedBadge from './VerifiedBadge.svelte';

  let { author, size = 14 }: { author: TweetAuthor; size?: number } = $props();
</script>

{#if author.verification || author.verified || author.affiliation?.badgeUrl}
  <span class="inline-flex shrink-0 items-center gap-1">
    {#if author.verification}
      <VerifiedBadge kind={author.verification} {size} />
    {:else if author.verified}
      <VerifiedBadge kind="blue" {size} />
    {/if}

    {#if author.affiliation?.badgeUrl}
      <img
        src={inlineMediaSrc(author.affiliation.badgeUrl)}
        alt={author.affiliation.description
          ? `${author.affiliation.description} affiliation badge`
          : 'Affiliation badge'}
        title={author.affiliation.description ?? 'Affiliation'}
        class="h-4 w-4 shrink-0 rounded-[3px] object-cover"
        loading="lazy"
      />
    {/if}
  </span>
{/if}
