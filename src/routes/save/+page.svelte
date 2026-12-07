<script lang="ts">
  import { page } from '$app/state';
  import Alert from '#lib/components/Alert.svelte';
  import Spinner from '#lib/components/Spinner.svelte';
  import ToolHeader from '#lib/components/ToolHeader.svelte';
  import { driveEnabled, googleClientId } from '#lib/client/config';
  import { buildFilename, extensionFromUrl, formatBytes } from '#lib/client/download';
  import { fetchMediaBlob, saveBlobToDrive, type DriveFile } from '#lib/client/drive';

  let mode = $state<'url' | 'file'>('url');
  let mediaUrl = $state('');
  let customName = $state('');
  let file = $state<File | null>(null);

  let busy = $state(false);
  let error = $state('');
  let status = $state('');
  let saved = $state<DriveFile | null>(null);

  const origin = $derived(page.url.origin);

  async function save(blob: Blob, filename: string) {
    busy = true;
    error = '';
    saved = null;

    try {
      status = `Uploading ${formatBytes(blob.size)} to Google Drive…`;
      saved = await saveBlobToDrive({ clientId: googleClientId, blob, filename });
      status = 'Saved to Google Drive.';
    } catch (caught) {
      status = '';
      error = caught instanceof Error ? caught.message : 'Could not save to Google Drive.';
    } finally {
      busy = false;
    }
  }

  async function saveFromUrl() {
    if (!mediaUrl.trim() || busy) return;

    busy = true;
    error = '';
    saved = null;

    try {
      status = 'Downloading media through the Sedara proxy…';
      const blob = await fetchMediaBlob(mediaUrl.trim());
      busy = false;

      const filename =
        customName.trim() ||
        buildFilename(['sedara', 'media'], extensionFromUrl(mediaUrl.trim(), 'bin'));

      await save(blob, filename);
    } catch (caught) {
      status = '';
      error = caught instanceof Error ? caught.message : 'Could not download that media.';
      busy = false;
    }
  }

  async function saveFromFile() {
    if (!file || busy) return;

    const filename = customName.trim() || file.name || 'sedara-file';
    await save(file, filename);
  }
</script>

<svelte:head>
  <title>Save to Google Drive · Sedara</title>
  <meta name="description" content="Optionally save downloaded media to Google Drive with the drive.file scope." />
</svelte:head>

<ToolHeader
  title="Save to Drive"
  description="An optional integration: send a downloaded file straight to Google Drive using plain fetch and the drive.file scope. It is activated only when PUBLIC_GOOGLE_CLIENT_ID is configured."
  icon="cloud"
  eyebrow="Optional"
  badge="Opt-in"
/>

<div class="mt-8 space-y-6">
  {#if !driveEnabled}
    <Alert
      type="info"
      title="Not configured"
      message="Google Drive saving is disabled because PUBLIC_GOOGLE_CLIENT_ID is empty. Everything else in Sedara works without it."
    />

    <section class="card space-y-4 p-5 sm:p-6">
      <h2 class="text-lg font-semibold text-white">Enable it in four steps</h2>
      <ol class="space-y-4 text-sm leading-relaxed text-mist-300">
        <li class="flex gap-3">
          <span class="badge-brand h-fit">1</span>
          <span>
            Create an OAuth client (type <strong>Web application</strong>) in the
            <a
              class="link"
              href="https://console.cloud.google.com/apis/credentials"
              target="_blank"
              rel="noopener noreferrer">Google Cloud console</a
            >.
          </span>
        </li>
        <li class="flex gap-3">
          <span class="badge-brand h-fit">2</span>
          <span>Enable the Google Drive API for that project.</span>
        </li>
        <li class="flex gap-3">
          <span class="badge-brand h-fit">3</span>
          <span>
            Add this origin as an authorized JavaScript origin:
            <span class="mt-1 block font-mono text-xs break-all text-aqua-300">{origin}</span>
          </span>
        </li>
        <li class="flex gap-3">
          <span class="badge-brand h-fit">4</span>
          <span>
            Add the client ID to your environment and rebuild:
            <span
              class="mt-1 block rounded-lg border border-ink-700 bg-ink-950 p-2 font-mono text-xs break-all text-mist-200"
            >
              PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
            </span>
          </span>
        </li>
      </ol>
      <p class="text-xs leading-relaxed text-mist-500">
        Sedara requests only <span class="kbd">drive.file</span>, which lets the app create files
        and manage the ones it created — it cannot read the rest of your Drive.
      </p>
    </section>
  {:else}
    <div class="card space-y-5 p-5 sm:p-6">
      <div class="inline-flex rounded-xl border border-ink-700 bg-ink-900 p-1">
        <button
          type="button"
          class="rounded-lg px-3 py-1.5 text-xs font-semibold transition {mode === 'url'
            ? 'bg-ink-700 text-white shadow'
            : 'text-mist-400 hover:text-white'}"
          onclick={() => (mode = 'url')}
        >
          From a media URL
        </button>
        <button
          type="button"
          class="rounded-lg px-3 py-1.5 text-xs font-semibold transition {mode === 'file'
            ? 'bg-ink-700 text-white shadow'
            : 'text-mist-400 hover:text-white'}"
          onclick={() => (mode = 'file')}
        >
          From this device
        </button>
      </div>

      {#if mode === 'url'}
        <div class="space-y-3">
          <label class="label" for="media-url">Media URL</label>
          <input
            id="media-url"
            bind:value={mediaUrl}
            class="input"
            placeholder="https://pbs.twimg.com/media/…?name=orig"
            autocomplete="off"
            spellcheck="false"
          />
          <p class="text-xs text-mist-500">
            Only pbs.twimg.com and video.twimg.com are accepted by the proxy.
          </p>
        </div>
      {:else}
        <div class="space-y-3">
          <label class="label" for="file-input">File</label>
          <input
            id="file-input"
            type="file"
            class="input file:mr-3 file:rounded-lg file:border-0 file:bg-ink-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            onchange={(event) => {
              file = event.currentTarget.files?.[0] ?? null;
            }}
          />
          {#if file}
            <p class="text-xs text-mist-400">{file.name} · {formatBytes(file.size)}</p>
          {/if}
        </div>
      {/if}

      <div class="space-y-3">
        <label class="label" for="custom-name">Filename (optional)</label>
        <input
          id="custom-name"
          bind:value={customName}
          class="input"
          placeholder="sedara-download"
          autocomplete="off"
        />
      </div>

      <div class="flex flex-wrap items-center gap-2">
        {#if mode === 'url'}
          <button
            type="button"
            class="btn btn-primary"
            disabled={busy || !mediaUrl.trim()}
            onclick={saveFromUrl}
          >
            {#if busy}<Spinner size={15} />{/if}
            Save to Google Drive
          </button>
        {:else}
          <button type="button" class="btn btn-primary" disabled={busy || !file} onclick={saveFromFile}>
            {#if busy}<Spinner size={15} />{/if}
            Save to Google Drive
          </button>
        {/if}
      </div>

      {#if status}
        <p class="text-xs text-mist-400">{status}</p>
      {/if}

      {#if error}
        <Alert message={error} />
      {/if}

      {#if saved}
        <Alert type="success" title="Saved" message={`${saved.name} is now in your Drive.`} />
        {#if saved.webViewLink}
          <a class="link text-xs" href={saved.webViewLink} target="_blank" rel="noopener noreferrer">
            Open in Google Drive
          </a>
        {/if}
      {/if}
    </div>

    <p class="text-[11px] leading-relaxed text-mist-500">
      Sign-in uses Google Identity Services in the browser. No token is ever sent to the Sedara
      server, and the access token lives only in memory for the duration of the request.
    </p>
  {/if}
</div>
