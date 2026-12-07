<script lang="ts">
  import Alert from '#lib/components/Alert.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import UrlForm from '#lib/components/UrlForm.svelte';
  import { copyText } from '#lib/client/download';
  import { cleanXUrl, type CleanedLink } from '#lib/client/xurl';

  let input = $state('');
  let cleaned = $state<CleanedLink | null>(null);
  let error = $state('');
  let copiedHost = $state('');
  let copyError = $state('');
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  function run() {
    error = '';
    copyError = '';
    copiedHost = '';
    cleaned = cleanXUrl(input);
    if (!cleaned) {
      error = 'Paste a valid x.com, twitter.com, fxtwitter.com, fixupx.com, or vxtwitter.com URL.';
    }
  }

  async function copyVariant(host: string, url: string) {
    copyError = '';
    try {
      await copyText(url);
      copiedHost = host;
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedHost = '';
      }, 1800);
    } catch {
      copyError = 'Could not copy that link.';
    }
  }
</script>

<svelte:head>
  <title>Link Cleaner · Sedara</title>
  <meta
    name="description"
    content="Strip tracking parameters from X and Twitter links, then copy clean x.com, fxtwitter.com, fixupx.com, or vxtwitter.com URLs."
  />
</svelte:head>

<ToolHeader
  title="Link Cleaner & Embed Fixer"
  description="Paste any X or Twitter URL with ?t=…&s=… tracking junk. Sedara keeps the path, drops every query string and fragment, and gives you clean links for x.com, fxtwitter.com, fixupx.com, and vxtwitter.com."
  icon="link"
  eyebrow="Content & Threads"
  clientOnly
/>

<div class="mt-8 space-y-6">
  <div class="card p-5 sm:p-6">
    <UrlForm
      bind:value={input}
      onsubmit={run}
      submitLabel="Clean link"
      placeholder="https://x.com/user/status/1234567890?s=20&t=tracking"
      examples={[
        'https://x.com/SpaceX/status/1732824684683784516?s=20&t=abc123',
        'https://twitter.com/NASA/status/2051361508181856362?ref_src=twsrc%5Etfw'
      ]}
      hint="Everything after the path is removed. The tool never sends the URL anywhere."
    />
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if copyError}
    <Alert message={copyError} />
  {/if}

  {#if cleaned}
    <section class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-lg font-semibold text-white">Clean links</h2>
          <p class="text-xs text-mist-500">
            Path preserved from <span class="font-mono text-mist-300">{cleaned.host}</span>.
          </p>
        </div>
        {#if cleaned.removed.length > 0}
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs text-mist-500">Removed:</span>
            {#each cleaned.removed as item}
              <span class="chip font-mono">{item}</span>
            {/each}
          </div>
        {:else}
          <span class="chip">No query string found</span>
        {/if}
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        {#each cleaned.variants as variant (variant.host)}
          <div class="card flex flex-col gap-3 p-4">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-white">{variant.host}</span>
              <a
                class="text-xs text-mist-500 transition hover:text-mist-200"
                href={variant.url}
                target="_blank"
                rel="noreferrer"
              >
                Open
                <Icon name="external" size={12} class="inline" />
              </a>
            </div>

            <code class="block overflow-x-auto rounded-lg border border-ink-700 bg-ink-950/70 px-3 py-2 font-mono text-xs whitespace-nowrap text-mist-200">
              {variant.url}
            </code>

            <button
              type="button"
              class="btn btn-secondary btn-sm self-start"
              onclick={() => copyVariant(variant.host, variant.url)}
            >
              <Icon name={copiedHost === variant.host ? 'check' : 'copy'} size={13} />
              {copiedHost === variant.host ? 'Copied!' : 'Copy link'}
            </button>
          </div>
        {/each}
      </div>

      <p class="text-xs leading-relaxed text-mist-500">
        Tip: use <span class="kbd">fxtwitter.com</span> or <span class="kbd">fixupx.com</span> when
        you want X's embeds to render reliably in Discord, Telegram, or a chat app.
      </p>
    </section>
  {/if}
</div>
