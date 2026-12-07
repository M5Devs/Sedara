<script lang="ts">
  let { value = 0, label = '' }: { value?: number; label?: string } = $props();

  const percent = $derived(Math.round(Math.min(1, Math.max(0, value)) * 100));
</script>

<div class="space-y-1.5">
  {#if label}
    <div class="flex items-center justify-between text-xs text-mist-400">
      <span>{label}</span>
      <span class="font-mono text-mist-300">{percent}%</span>
    </div>
  {/if}
  <div
    class="h-2 overflow-hidden rounded-full bg-ink-700"
    role="progressbar"
    aria-valuenow={percent}
    aria-valuemin={0}
    aria-valuemax={100}
  >
    <div
      class="h-full rounded-full transition-[width] duration-300"
      style="width: {percent}%; background-image: linear-gradient(90deg, #8b5cf6, #22d3ee);"
    ></div>
  </div>
</div>
