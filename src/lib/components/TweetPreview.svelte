<script lang="ts">
  import type { Tweet } from '#lib/types';
  import { formatCount, formatTimestamp, inlineMediaSrc } from '#lib/client/download';
  import AuthorBadges from './AuthorBadges.svelte';

  let { tweet }: { tweet: Tweet } = $props();
</script>

<article class="card p-4 sm:p-5">
  <div class="flex items-start gap-3">
    {#if tweet.author.avatarUrl}
      <img
        src={inlineMediaSrc(tweet.author.avatarUrl)}
        alt=""
        class="h-11 w-11 shrink-0 object-cover ring-1 ring-ink-600"
        class:rounded-md={tweet.author.squareAvatar}
        class:rounded-full={!tweet.author.squareAvatar}
        loading="lazy"
      />
    {/if}

    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
        <span class="font-semibold text-white">{tweet.author.name}</span>
        <AuthorBadges author={tweet.author} size={14} />
        <span class="text-mist-500">@{tweet.author.screenName}</span>
        <span class="text-mist-500">·</span>
        <span class="text-mist-500">{formatTimestamp(tweet.createdAtTimestamp)}</span>
      </div>

      <p class="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-mist-100">
        {tweet.text}
      </p>

      <div class="mt-3 flex flex-wrap gap-x-5 gap-y-1">
        <span class="stat-pill">{formatCount(tweet.stats.replies)} replies</span>
        <span class="stat-pill">{formatCount(tweet.stats.retweets)} reposts</span>
        <span class="stat-pill">{formatCount(tweet.stats.likes)} likes</span>
        <span class="stat-pill">{formatCount(tweet.stats.views)} views</span>
      </div>
    </div>
  </div>
</article>
