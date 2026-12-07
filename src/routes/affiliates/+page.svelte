<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import { affiliateMediaSrc, copyText } from '#lib/client/download';
  import directoryData from '#lib/data/affiliates.json';
  import type { AffiliateDirectory, AffiliateDirectoryEntry } from '#lib/types';

  const directory = directoryData as AffiliateDirectory;

  let query = $state('');
  const filtered = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return directory.affiliates;
    return directory.affiliates.filter((entry) =>
      [entry.handle, entry.organization, entry.id ?? '', ...entry.tags].some((value) =>
        value.toLowerCase().includes(needle)
      )
    );
  });

  let formHandle = $state('');
  let formOrganization = $state('');
  let formBadgeUrl = $state('');
  let formProfileUrl = $state('');
  let formTags = $state('');
  let formVerified = $state(true);
  let errors = $state<Record<string, string>>({});
  let submission = $state<AffiliateDirectoryEntry | null>(null);
  let issueUrl = $state('');
  let copyState = $state<'idle' | 'copied' | 'error'>('idle');
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  function isAllowedBadgeUrl(value: string): boolean {
    if (value.startsWith('/')) return true;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'pbs.twimg.com';
    } catch {
      return false;
    }
  }

  function isXProfileUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return (
        url.protocol === 'https:' &&
        ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'].includes(url.hostname) &&
        url.pathname.split('/').filter(Boolean).length > 0
      );
    } catch {
      return false;
    }
  }

  function submitForm() {
    const nextErrors: Record<string, string> = {};
    const handle = formHandle.trim().replace(/^@/, '');
    const organization = formOrganization.trim();
    const badgeUrl = formBadgeUrl.trim();
    const profileUrl = formProfileUrl.trim() || `https://x.com/${handle}`;
    const tags = formTags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 6);

    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
      nextErrors.handle = 'Use a valid X handle (letters, numbers, underscores; max 15).';
    }
    if (!organization) nextErrors.organization = 'Add the organization or brand name.';
    if (organization.length > 60) nextErrors.organization = 'Keep the name under 60 characters.';
    if (!isAllowedBadgeUrl(badgeUrl)) {
      nextErrors.badgeUrl = 'Use an https://pbs.twimg.com/... URL or a local /path asset.';
    }
    if (!isXProfileUrl(profileUrl)) {
      nextErrors.profileUrl = 'Use an x.com or twitter.com profile URL.';
    }
    if (tags.some((tag) => tag.length > 24)) {
      nextErrors.tags = 'Keep each tag under 24 characters.';
    }

    errors = nextErrors;
    if (Object.keys(nextErrors).length > 0) {
      submission = null;
      issueUrl = '';
      return;
    }

    const entry: AffiliateDirectoryEntry = {
      handle,
      organization,
      badgeUrl,
      profileUrl,
      verified: formVerified,
      tags
    };
    const title = `Add affiliate: @${handle} → ${organization}`;
    const body = [
      '### Community affiliate directory submission',
      '',
      '```json',
      JSON.stringify(entry, null, 2),
      '```',
      '',
      '- [x] I verified this account belongs to the organization.',
      '- [x] The badge image is a public pbs.twimg.com URL or a local asset.',
      '',
      '_Submitted via the Sedara affiliate directory form._'
    ].join('\n');

    submission = entry;
    copyState = 'idle';
    issueUrl = `https://github.com/M5Devs/Sedara/issues/new?${new URLSearchParams({
      title,
      body
    }).toString()}`;
  }

  function clearForm() {
    if (copyTimer) clearTimeout(copyTimer);
    formHandle = '';
    formOrganization = '';
    formBadgeUrl = '';
    formProfileUrl = '';
    formTags = '';
    formVerified = true;
    errors = {};
    submission = null;
    issueUrl = '';
    copyState = 'idle';
  }

  async function copyJson() {
    if (!submission) return;
    try {
      await copyText(JSON.stringify(submission, null, 2));
      copyState = 'copied';
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copyState = 'idle';
      }, 1800);
    } catch {
      copyState = 'error';
    }
  }
</script>

<svelte:head>
  <title>Affiliate Directory · Sedara</title>
  <meta
    name="description"
    content="Browse and search the community-maintained X affiliate badge directory, then submit a new entry through a pre-filled GitHub issue."
  />
</svelte:head>

<ToolHeader
  title="Community Affiliate Directory"
  description="A curated map of X handles to organization badges. Browse the directory, search by handle or brand, and submit new entries as a reviewable GitHub issue."
  icon="badge"
  eyebrow="Content & Threads"
/>

<div class="mt-8 space-y-6">
  <div class="card flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
    <div class="max-w-xl space-y-1">
      <p class="label">Directory API</p>
      <p class="text-sm leading-relaxed text-mist-400">
        Other apps can consume the same data at
        <a class="text-brand-300 hover:text-white" href="/api/affiliates">/api/affiliates</a>.
        The endpoint sends CORS and caching headers.
      </p>
    </div>
    <span class="chip self-start sm:self-auto">{directory.affiliates.length} entries</span>
  </div>

  <div class="card space-y-4 p-5 sm:p-6">
    <label class="label" for="affiliate-search">Search directory</label>
    <input
      id="affiliate-search"
      class="input"
      type="search"
      bind:value={query}
      placeholder="Search @handle, organization, or tag…"
      autocomplete="off"
    />
  </div>

  {#if filtered.length > 0}
    <section class="space-y-3" aria-label="Affiliate directory">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-lg font-semibold text-white">Verified examples</h2>
        <span class="text-xs text-mist-500">{filtered.length} shown</span>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {#each filtered as entry (entry.handle)}
          <article class="card flex flex-col gap-3 p-4">
            <div class="flex items-start gap-3">
              <img
                src={affiliateMediaSrc(entry.badgeUrl)}
                alt={`${entry.organization} affiliate badge`}
                class="h-10 w-10 shrink-0 rounded-[6px] object-cover ring-1 ring-ink-600"
                loading="lazy"
                referrerpolicy="no-referrer"
              />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <h3 class="truncate text-sm font-semibold text-white">@{entry.handle}</h3>
                  {#if entry.verified}<span class="badge-aqua">Verified</span>{/if}
                </div>
                <p class="truncate text-xs text-mist-400">{entry.organization}</p>
                {#if entry.id}<p class="mt-0.5 font-mono text-[10px] text-mist-600">id:{entry.id}</p>{/if}
              </div>
            </div>

            <div class="flex flex-wrap gap-1.5">
              {#each entry.tags as tag}
                <span class="chip text-[10px]">{tag}</span>
              {/each}
            </div>

            <a
              class="mt-auto inline-flex items-center gap-1 text-xs text-mist-400 transition hover:text-brand-300"
              href={entry.profileUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open profile
              <Icon name="external" size={12} />
            </a>
          </article>
        {/each}
      </div>
    </section>
  {:else}
    <Alert
      type="info"
      message="No directory entries match that search. Try a handle, organization, or tag."
    />
  {/if}

  <section class="card space-y-5 p-5 sm:p-6" aria-labelledby="submit-affiliate">
    <div class="space-y-1">
      <h2 id="submit-affiliate" class="text-lg font-semibold text-white">Submit an affiliate</h2>
      <p class="text-sm leading-relaxed text-mist-400">
        This form only prepares a GitHub issue. Nothing is sent until you open the issue and
        submit it yourself, so maintainers can review every entry.
      </p>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <div class="space-y-1.5">
        <label class="label" for="affiliate-handle">X handle</label>
        <input
          id="affiliate-handle"
          class="input"
          type="text"
          bind:value={formHandle}
          placeholder="@SpaceX"
          autocomplete="off"
          spellcheck="false"
        />
        {#if errors.handle}<p class="text-xs text-rose-400">{errors.handle}</p>{/if}
      </div>

      <div class="space-y-1.5">
        <label class="label" for="affiliate-organization">Organization</label>
        <input
          id="affiliate-organization"
          class="input"
          type="text"
          bind:value={formOrganization}
          placeholder="SpaceX"
          autocomplete="off"
        />
        {#if errors.organization}<p class="text-xs text-rose-400">{errors.organization}</p>{/if}
      </div>

      <div class="space-y-1.5 sm:col-span-2">
        <label class="label" for="affiliate-badge-url">Badge image URL</label>
        <input
          id="affiliate-badge-url"
          class="input"
          type="url"
          bind:value={formBadgeUrl}
          placeholder="https://pbs.twimg.com/profile_images/.../avatar.jpg"
          autocomplete="off"
        />
        {#if errors.badgeUrl}
          <p class="text-xs text-rose-400">{errors.badgeUrl}</p>
        {:else}
          <p class="text-[11px] text-mist-500">
            Use a clean pbs.twimg.com profile image URL. Size suffixes are normalized by the
            directory renderer.
          </p>
        {/if}
      </div>

      <div class="space-y-1.5 sm:col-span-2">
        <label class="label" for="affiliate-profile-url">Profile URL <span class="text-mist-600">(optional)</span></label>
        <input
          id="affiliate-profile-url"
          class="input"
          type="url"
          bind:value={formProfileUrl}
          placeholder="https://x.com/SpaceX"
          autocomplete="off"
        />
        {#if errors.profileUrl}<p class="text-xs text-rose-400">{errors.profileUrl}</p>{/if}
      </div>

      <div class="space-y-1.5">
        <label class="label" for="affiliate-tags">Tags <span class="text-mist-600">(comma-separated)</span></label>
        <input
          id="affiliate-tags"
          class="input"
          type="text"
          bind:value={formTags}
          placeholder="space, aerospace"
          autocomplete="off"
        />
        {#if errors.tags}<p class="text-xs text-rose-400">{errors.tags}</p>{/if}
      </div>

      <label class="flex items-center gap-2 self-end pb-2 text-xs text-mist-300">
        <input type="checkbox" bind:checked={formVerified} class="h-4 w-4 accent-brand-500" />
        I verified this affiliation
      </label>
    </div>

    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn btn-primary" onclick={submitForm}>
        Prepare GitHub issue
      </button>
      <button type="button" class="btn btn-secondary" onclick={clearForm}>Clear</button>
    </div>

    {#if submission}
      <div class="space-y-3 border-t border-ink-700 pt-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-white">Review your entry</h3>
            <p class="text-xs text-mist-500">Open the issue to submit it for review.</p>
          </div>
          <span class="chip">JSON preview</span>
        </div>

        <pre class="max-h-72 overflow-auto rounded-xl border border-ink-700 bg-ink-950/70 p-3 font-mono text-[11px] leading-relaxed text-mist-200">{JSON.stringify(submission, null, 2)}</pre>

        {#if copyState === 'error'}
          <Alert type="error" message="Could not copy the JSON. Select it manually instead." />
        {/if}

        <div class="flex flex-wrap gap-2">
          <a class="btn btn-primary" href={issueUrl} target="_blank" rel="noreferrer">
            <Icon name="github" size={15} />
            Open pre-filled GitHub issue
          </a>
          <button type="button" class="btn btn-secondary" onclick={copyJson}>
            <Icon name={copyState === 'copied' ? 'check' : 'copy'} size={14} />
            {copyState === 'copied' ? 'Copied JSON' : 'Copy JSON'}
          </button>
        </div>
      </div>
    {/if}
  </section>
</div>
