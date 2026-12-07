<script lang="ts">
  import Icon from './Icon.svelte';

  type AlertType = 'error' | 'info' | 'success' | 'warning';

  let {
    type = 'error',
    title = '',
    message
  }: { type?: AlertType; title?: string; message: string } = $props();

  const styles: Record<AlertType, string> = {
    error: 'border-rose-400/30 bg-rose-400/5 text-rose-400',
    info: 'border-brand-500/30 bg-brand-500/5 text-brand-300',
    success: 'border-emerald-400/30 bg-emerald-400/5 text-emerald-400',
    warning: 'border-amber-400/30 bg-amber-400/5 text-amber-400'
  };
</script>

<div
  class="flex items-start gap-3 rounded-xl border px-4 py-3 text-sm {styles[type]}"
  role={type === 'error' ? 'alert' : 'status'}
>
  <Icon name={type === 'success' ? 'check' : type === 'error' ? 'close' : 'shield'} size={16} class="mt-0.5 shrink-0" />
  <div class="min-w-0 space-y-0.5">
    {#if title}<p class="font-semibold">{title}</p>{/if}
    <p class="leading-relaxed text-mist-200">{message}</p>
  </div>
</div>
