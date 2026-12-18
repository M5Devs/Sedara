<script lang="ts">
  import '../app.css';
  import Sidebar from '#lib/components/Sidebar.svelte';
  import Icon from '#lib/components/Icon.svelte';

  let { children } = $props();
  let menuOpen = $state(false);
</script>

<div class="min-h-dvh lg:grid lg:grid-cols-[288px_minmax(0,1fr)]">
  <Sidebar open={menuOpen} onclose={() => (menuOpen = false)} />

  {#if menuOpen}
    <button
      type="button"
      class="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
      aria-label="Close navigation"
      onclick={() => (menuOpen = false)}
    ></button>
  {/if}

  <div class="flex min-w-0 flex-col">
    <header
      class="sticky top-0 z-30 flex items-center gap-3 border-b border-ink-700/60 bg-ink-950/80 px-4 py-3 backdrop-blur lg:hidden"
    >
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        aria-label="Open navigation"
        onclick={() => (menuOpen = true)}
      >
        <Icon name="menu" size={18} />
      </button>
      <a href="/" class="flex items-center gap-2 font-bold text-white">
        <span
          class="grid h-7 w-7 place-items-center rounded-lg text-white"
          style="background-image: linear-gradient(135deg, #7c3aed, #06b6d4);"
        >
          <Icon name="sparkles" size={15} />
        </span>
        Sedara
      </a>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      {@render children()}
    </main>

    <footer class="mx-auto w-full max-w-6xl px-4 pb-8 text-xs text-mist-500 sm:px-6 lg:px-10">
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-ink-700/60 pt-5">
        <p class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>Sedara — open source under AGPL-3.0.</span>
          <a
            class="inline-flex items-center gap-1 transition hover:text-mist-200"
            href="https://github.com/M5Devs/Sedara"
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="github" size={13} />
            GitHub
          </a>
        </p>
        <p class="max-w-xl">
          Not affiliated with X Corp. or Bluesky Social PBC. X metadata comes from FxTwitter and
          VxTwitter; Bluesky metadata comes from the public API. Media is streamed through a
          host-allowlisted proxy.
        </p>
      </div>
    </footer>
  </div>
</div>
