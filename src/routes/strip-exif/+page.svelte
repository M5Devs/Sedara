<script lang="ts">
  import { onDestroy } from 'svelte';
  import Alert from '#lib/components/Alert.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import { formatBytes } from '#lib/client/download';
  import { stripImageMetadata, STRIPPABLE_TYPES, type StrippedImage } from '#lib/client/image';

  type Item = {
    id: string;
    file: File;
    beforeUrl: string;
    afterUrl: string;
    result: StrippedImage;
  };

  let items = $state<Item[]>([]);
  let dragging = $state(false);
  let busy = $state(false);
  let error = $state('');
  let inputEl = $state<HTMLInputElement>();
  let counter = 0;

  const totalBefore = $derived(items.reduce((sum, item) => sum + item.result.beforeBytes, 0));
  const totalAfter = $derived(items.reduce((sum, item) => sum + item.result.afterBytes, 0));

  function isSupported(file: File): boolean {
    return STRIPPABLE_TYPES.has(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
  }

  function outputName(file: File, extension: string): string {
    const base = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9._-]+/g, '-');
    return `${base || 'sedara-image'}-clean.${extension}`;
  }

  function changeLabel(item: Item): string {
    const before = item.result.beforeBytes;
    const after = item.result.afterBytes;
    if (!before || before === after) return 'same size';
    const percent = Math.round((Math.abs(after - before) / before) * 100);
    return after < before ? `${percent}% smaller` : `${percent}% larger`;
  }

  async function addFiles(files: FileList | File[]) {
    const selected = [...files].filter(isSupported);
    if (selected.length === 0) {
      error = 'Choose a JPEG, PNG, or WebP image.';
      return;
    }

    busy = true;
    error = '';
    for (const file of selected) {
      try {
        const result = await stripImageMetadata(file);
        items = [
          ...items,
          {
            id: `${Date.now()}-${counter++}`,
            file,
            beforeUrl: URL.createObjectURL(file),
            afterUrl: URL.createObjectURL(result.blob),
            result
          }
        ];
      } catch (caught) {
        error = caught instanceof Error ? caught.message : `Could not process ${file.name}.`;
      }
    }
    busy = false;
    if (inputEl) inputEl.value = '';
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    dragging = false;
    if (event.dataTransfer?.files?.length) void addFiles(event.dataTransfer.files);
  }

  function removeItem(id: string) {
    const item = items.find((entry) => entry.id === id);
    if (item) {
      URL.revokeObjectURL(item.beforeUrl);
      URL.revokeObjectURL(item.afterUrl);
    }
    items = items.filter((entry) => entry.id !== id);
  }

  function clearAll() {
    for (const item of items) {
      URL.revokeObjectURL(item.beforeUrl);
      URL.revokeObjectURL(item.afterUrl);
    }
    items = [];
    error = '';
  }

  onDestroy(() => {
    for (const item of items) {
      URL.revokeObjectURL(item.beforeUrl);
      URL.revokeObjectURL(item.afterUrl);
    }
  });
</script>

<svelte:head>
  <title>EXIF & Metadata Stripper · Sedara</title>
  <meta
    name="description"
    content="Remove EXIF, GPS location, camera, and other metadata from JPEG, PNG, and WebP images in your browser."
  />
</svelte:head>

<ToolHeader
  title="EXIF & Metadata Stripper"
  description="Drop a photo and Sedara redraws it through an offscreen canvas before re-encoding it. The clean file keeps the pixels and drops EXIF, GPS location, camera details, and other embedded metadata. Nothing is uploaded."
  icon="shield"
  eyebrow="Privacy & Utils"
  clientOnly
/>

<div class="mt-8 space-y-6">
  <div
    class="card flex flex-col items-center justify-center gap-3 border-dashed p-8 text-center transition sm:p-12 {dragging
      ? 'border-brand-500 bg-brand-500/5'
      : 'hover:border-brand-500/40'}"
    role="button"
    tabindex="0"
    onclick={() => inputEl?.click()}
    onkeydown={(event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        inputEl?.click();
      }
    }}
    ondragover={(event) => {
      event.preventDefault();
      dragging = true;
    }}
    ondragleave={() => (dragging = false)}
    ondrop={onDrop}
  >
    <input
      bind:this={inputEl}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple
      class="hidden"
      onchange={(event) => {
        const files = inputEl?.files ?? (event.target as HTMLInputElement | null)?.files;
        if (files?.length) void addFiles(files);
      }}
    />

    <span class="grid h-14 w-14 place-items-center rounded-2xl border border-brand-500/30 bg-brand-500/10 text-brand-300">
      {#if busy}<Spinner size={24} />{:else}<Icon name="shield" size={26} />{/if}
    </span>

    <div class="space-y-1">
      <p class="font-semibold text-white">
        {busy ? 'Removing metadata…' : 'Drop images here or click to browse'}
      </p>
      <p class="text-sm text-mist-400">JPEG, PNG, or WebP · multiple files supported</p>
    </div>

    <p class="max-w-lg text-xs leading-relaxed text-mist-500">
      Canvas re-encoding removes EXIF, GPS, camera, and XMP metadata. PNG and WebP transparency is
      preserved; JPEG is re-encoded at 92% quality.
    </p>
  </div>

  {#if error}
    <Alert message={error} />
  {/if}

  {#if items.length > 0}
    <div class="card flex flex-wrap items-center justify-between gap-4 p-4">
      <div class="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span class="text-mist-400">
          Before <strong class="text-white">{formatBytes(totalBefore)}</strong>
        </span>
        <span class="text-mist-400">
          After <strong class="text-white">{formatBytes(totalAfter)}</strong>
        </span>
        <span class="text-mist-400">
          {items.length} image{items.length === 1 ? '' : 's'}
        </span>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" onclick={clearAll}>
        <Icon name="close" size={13} />
        Clear all
      </button>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      {#each items as item (item.id)}
        <article class="card overflow-hidden">
          <div class="grid grid-cols-2 gap-px bg-ink-700">
            <figure class="bg-ink-900 p-2">
              <img
                src={item.beforeUrl}
                alt="Original preview of {item.file.name}"
                class="aspect-square w-full object-contain"
              />
              <figcaption class="mt-1 text-center text-[10px] tracking-wide text-mist-500 uppercase">
                Before
              </figcaption>
            </figure>
            <figure class="bg-ink-900 p-2">
              <img
                src={item.afterUrl}
                alt="Clean preview of {item.file.name}"
                class="aspect-square w-full object-contain"
              />
              <figcaption class="mt-1 text-center text-[10px] tracking-wide text-emerald-400 uppercase">
                After
              </figcaption>
            </figure>
          </div>

          <div class="space-y-3 p-4">
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-white" title={item.file.name}>
                {item.file.name}
              </p>
              <p class="text-xs text-mist-500">
                {item.result.width}×{item.result.height} · {item.result.type.replace('image/', '').toUpperCase()}
              </p>
            </div>

            <div class="grid grid-cols-3 gap-2 text-xs">
              <div class="rounded-lg border border-ink-700 bg-ink-900/60 p-2">
                <p class="text-mist-500">Before</p>
                <p class="mt-0.5 font-semibold text-white">{formatBytes(item.result.beforeBytes)}</p>
              </div>
              <div class="rounded-lg border border-ink-700 bg-ink-900/60 p-2">
                <p class="text-mist-500">After</p>
                <p class="mt-0.5 font-semibold text-white">{formatBytes(item.result.afterBytes)}</p>
              </div>
              <div class="rounded-lg border border-ink-700 bg-ink-900/60 p-2">
                <p class="text-mist-500">Change</p>
                <p class="mt-0.5 font-semibold text-emerald-400">{changeLabel(item)}</p>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <a
                class="btn btn-primary btn-sm"
                href={item.afterUrl}
                download={outputName(item.file, item.result.extension)}
              >
                <Icon name="download" size={13} />
                Download clean image
              </a>
              <button type="button" class="btn btn-secondary btn-sm" onclick={() => removeItem(item.id)}>
                Remove
              </button>
            </div>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</div>
