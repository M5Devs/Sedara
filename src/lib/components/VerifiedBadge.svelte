<script lang="ts">
  import type { VerificationType } from '#lib/types';

  let {
    kind = 'blue',
    size = 16,
    label
  }: { kind?: VerificationType; size?: number; label?: string } = $props();

  const gradientId = $props.id();
  const colors: Record<VerificationType, string> = {
    blue: '#1d9bf0',
    gold: '#e2b719',
    gray: '#829aab'
  };
  const labels: Record<VerificationType, string> = {
    blue: 'Verified',
    gold: 'Verified organization',
    gray: 'Verified government'
  };
  const ariaLabel = $derived(label ?? labels[kind]);
</script>

<svg
  viewBox="0 0 24 24"
  width={size}
  height={size}
  role="img"
  aria-label={ariaLabel}
  class="shrink-0"
>
  <defs>
    <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f9d649" />
      <stop offset="55%" stop-color="#e2b719" />
      <stop offset="100%" stop-color="#d49a00" />
    </linearGradient>
  </defs>
  <path
    fill={kind === 'gold' ? `url(#${gradientId})` : colors[kind]}
    fill-rule="evenodd"
    d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z"
  />
  <path
    fill="#fff"
    d="M10.54 16.2 6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z"
  />
</svg>
