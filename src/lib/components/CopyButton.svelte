<script lang="ts">
  import { copyText } from '#lib/client/download';
  import Icon from './Icon.svelte';

  let {
    text,
    label = 'Copy',
    copiedLabel = 'Copied'
  }: { text: string; label?: string; copiedLabel?: string } = $props();

  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    try {
      await copyText(text);
      copied = true;
      clearTimeout(timer);
      timer = setTimeout(() => (copied = false), 1600);
    } catch {
      copied = false;
    }
  }
</script>

<button type="button" class="btn btn-secondary btn-sm" onclick={copy} aria-live="polite">
  <Icon name={copied ? 'check' : 'copy'} size={14} />
  {copied ? copiedLabel : label}
</button>
