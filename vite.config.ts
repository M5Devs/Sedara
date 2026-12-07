import adapterCloudflare from '@sveltejs/adapter-cloudflare';
import adapterNode from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// `ADAPTER=node npm run build` produces a self-hostable Node server.
// The default target is Cloudflare Workers (zero server cost).
const useNodeAdapter = process.env.ADAPTER === 'node';

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: useNodeAdapter ? adapterNode() : adapterCloudflare(),
      compilerOptions: {
        runes: true
      }
    })
  ]
});
