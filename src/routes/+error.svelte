<script lang="ts">
  import { page } from '$app/state';
</script>

<section class="mx-auto max-w-xl space-y-5 py-20 text-center">
  <p class="text-6xl font-bold tracking-tight text-white">{page.status}</p>
  <h1 class="text-2xl font-semibold text-white">
    {page.status === 404 ? 'That page went missing' : 'Something broke'}
  </h1>
  <p class="text-sm text-mist-400">{page.error?.message ?? 'An unexpected error occurred.'}</p>
  <div class="flex justify-center gap-3">
    <a href="/" class="btn btn-primary">Back to tools</a>
  </div>
</section>
