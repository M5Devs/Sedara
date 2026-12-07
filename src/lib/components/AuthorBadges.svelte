<script lang="ts">
  import type { TweetAuthor } from '#lib/types';
  import {
    resolveAffiliate,
    resolveVerification,
    type AffiliateChoice,
    type VerificationChoice
  } from '#lib/client/badges';
  import { inlineMediaSrc, isProxyableMediaUrl } from '#lib/client/download';
  import VerifiedBadge from './VerifiedBadge.svelte';

  let {
    author,
    size = 14,
    verification = 'auto',
    affiliate = 'auto',
    affiliateUrl = '',
    affiliateLabel = ''
  }: {
    author: TweetAuthor;
    size?: number;
    verification?: VerificationChoice;
    affiliate?: AffiliateChoice;
    affiliateUrl?: string;
    affiliateLabel?: string;
  } = $props();

  const resolvedVerification = $derived(resolveVerification(author, verification));
  const resolvedAffiliate = $derived(resolveAffiliate(author, affiliate, affiliateUrl, affiliateLabel));
  const affiliateSrc = $derived(
    resolvedAffiliate?.badgeUrl
      ? isProxyableMediaUrl(resolvedAffiliate.badgeUrl)
        ? inlineMediaSrc(resolvedAffiliate.badgeUrl)
        : resolvedAffiliate.badgeUrl
      : ''
  );
</script>

{#if resolvedVerification || affiliateSrc}
  <span class="inline-flex shrink-0 items-center gap-1">
    {#if resolvedVerification}
      <VerifiedBadge kind={resolvedVerification} {size} />
    {/if}

    {#if affiliateSrc}
      <img
        src={affiliateSrc}
        alt={resolvedAffiliate?.description
          ? `${resolvedAffiliate.description} affiliation badge`
          : 'Affiliation badge'}
        title={resolvedAffiliate?.description ?? 'Affiliation'}
        class="h-4 w-4 shrink-0 rounded-[3px] object-cover"
        loading="lazy"
        referrerpolicy="no-referrer"
      />
    {/if}
  </span>
{/if}
