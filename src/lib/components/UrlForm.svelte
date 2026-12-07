<script lang="ts">
  import Spinner from './Spinner.svelte';

  let {
    value = $bindable(''),
    placeholder = 'https://x.com/user/status/1234567890',
    submitLabel = 'Fetch',
    loading = false,
    examples = [] as string[],
    hint = '',
    onsubmit
  }: {
    value?: string;
    placeholder?: string;
    submitLabel?: string;
    loading?: boolean;
    examples?: string[];
    hint?: string;
    onsubmit?: () => void;
  } = $props();

  let inputEl = $state<HTMLInputElement>();

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) value = text.trim();
      inputEl?.focus();
    } catch {
      inputEl?.focus();
    }
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!loading && value.trim()) onsubmit?.();
  }
</script>

<form class="space-y-3" onsubmit={submit}>
  <div class="relative">
    <input
      bind:this={inputEl}
      bind:value
      class="input pr-36"
      {placeholder}
      autocomplete="off"
      spellcheck="false"
      aria-label="Tweet or profile URL"
    />
    <div class="absolute inset-y-0 right-2 flex items-center gap-1">
      <button type="button" class="btn btn-ghost btn-sm" onclick={paste}>Paste</button>
      <button type="submit" class="btn btn-primary btn-sm" disabled={loading || !value.trim()}>
        {#if loading}<Spinner size={13} />{/if}
        {loading ? 'Working…' : submitLabel}
      </button>
    </div>
  </div>

  {#if examples.length > 0}
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs text-mist-500">Try:</span>
      {#each examples as example}
        <button
          type="button"
          class="chip transition hover:border-brand-500/50 hover:text-white"
          onclick={() => (value = example)}
        >
          {example}
        </button>
      {/each}
    </div>
  {/if}

  {#if hint}
    <p class="text-xs leading-relaxed text-mist-500">{hint}</p>
  {/if}
</form>
