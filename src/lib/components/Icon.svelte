<script lang="ts">
  import type { IconName } from '#lib/tools';

  let {
    name,
    size = 20,
    strokeWidth = 1.8,
    class: className = ''
  }: { name: IconName; size?: number; strokeWidth?: number; class?: string } = $props();

  const icons: Record<IconName, string> = {
    photo:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.7"/><path d="m4 17.5 4.6-4.6a2 2 0 0 1 2.8 0L20 21"/>',
    video:
      '<rect x="2.5" y="5" width="13" height="14" rx="3"/><path d="m15.5 10 6-3.2v10.4l-6-3.2z"/>',
    gif: '<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><text x="12" y="15.2" text-anchor="middle" font-size="6.4" font-weight="700" font-family="ui-sans-serif, system-ui, sans-serif" fill="currentColor" stroke="none">GIF</text>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>',
    image:
      '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17.5 4.4-4.4a2 2 0 0 1 2.8 0L20 21"/>',
    text: '<path d="M5 6.5V4.5h14v2"/><path d="M12 4.5V20"/><path d="M8.5 20h7"/>',
    id: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><circle cx="8" cy="11" r="2"/><path d="M5 16.6c.7-1.5 1.7-2.1 3-2.1s2.3.6 3 2.1"/><path d="M14 10h4M14 13h4"/>',
    cloud:
      '<path d="M7 18.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 10.4a4 4 0 0 1 .5 7.9"/><path d="M12 20.5v-7.5"/><path d="m9.3 15.5 2.7-2.7 2.7 2.7"/>',
    sparkles:
      '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="m18.5 15.5 1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"/>',
    download:
      '<path d="M12 3.5v11.5"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 17v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2"/>',
    arrow: '<path d="M4 12h15"/><path d="m13.5 6.5 6 5.5-6 5.5"/>',
    check: '<path d="m5 12.5 4.6 4.6L19 7"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.6A2.6 2.6 0 0 0 12.4 3H6.5A3.5 3.5 0 0 0 3 6.5v5.9A2.6 2.6 0 0 0 5.6 15"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    shield:
      '<path d="M12 3 5 6v5.4c0 4.3 2.9 7.9 7 9.6 4.1-1.7 7-5.3 7-9.6V6z"/><path d="m9 12 2 2 4-4"/>',
    zap: '<path d="M13 2.5 4.8 13.4H11l-1 8.1 8.2-11H12z"/>',
    lock: '<rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
    external:
      '<path d="M14 4h6v6"/><path d="m20 4-9 9"/><path d="M18 14.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5"/>',
    play: '<path d="m9 6.5 8.5 5.5L9 17.5z"/>',
    layers:
      '<path d="m12 3.5 8.5 4.6L12 12.7 3.5 8.1z"/><path d="m3.5 12.6 8.5 4.6 8.5-4.6"/><path d="m3.5 16.9 8.5 4.6 8.5-4.6"/>',
    thread:
      '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.9 9.9 0 0 1-3.8-.7L3 21l1.8-4.2A8.4 8.4 0 1 1 21 11.5Z"/><path d="M8 10h8M8 13.5h5"/>',
    link:
      '<path d="M10 13a5 5 0 0 0 7.54.54l2-2a5 5 0 0 0-7.07-7.07l-1.15 1.15"/><path d="M14 11a5 5 0 0 0-7.54-.54l-2 2a5 5 0 0 0 7.07 7.07l1.15-1.15"/>',
    badge:
      '<path d="M12 3.2 14.7 6l3.8.5-.5 3.8 2 3.3-2.8 2.6-.4 3.8-3.8-.4L12 22l-2.1-2.4-3.8.4-.4-3.8-2.8-2.6 2-3.3-.5-3.8L8.2 6z"/><circle cx="12" cy="12.3" r="2.4"/>',
    butterfly:
      '<path fill="currentColor" stroke="none" d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"/>',
    github:
      '<path fill="currentColor" stroke="none" d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49v-1.72c-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.1-1.5-1.1-1.5-.9-.63.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.7 0 0 .84-.28 2.75 1.05a9.4 9.4 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.4.2 2.44.1 2.7.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9v2.82c0 .27.18.59.69.49A10.25 10.25 0 0 0 22 12.25C22 6.58 17.52 2 12 2Z"/>'
  };
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  class={className}
  aria-hidden="true"
>
  {@html icons[name]}
</svg>
