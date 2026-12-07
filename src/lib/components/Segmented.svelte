<script lang="ts" generics="T extends string | number">
  let {
    options,
    value = $bindable(),
    label = ''
  }: {
    options: Array<{ value: T; label: string }>;
    value: T;
    label?: string;
  } = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
  {#if label}<span class="label">{label}</span>{/if}
  <div class="inline-flex flex-wrap rounded-xl border border-ink-700 bg-ink-900 p-1">
    {#each options as option (option.value)}
      <button
        type="button"
        class="rounded-lg px-3 py-1.5 text-xs font-semibold transition {option.value === value
          ? 'bg-ink-700 text-white shadow'
          : 'text-mist-400 hover:text-white'}"
        aria-pressed={option.value === value}
        onclick={() => (value = option.value)}
      >
        {option.label}
      </button>
    {/each}
  </div>
</div>
