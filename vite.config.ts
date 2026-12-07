import adapterCloudflare from '@sveltejs/adapter-cloudflare';
import adapterNode from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// `ADAPTER=node npm run build` produces a self-hostable Node server.
// The default target is Cloudflare Workers (zero server cost).
const useNodeAdapter = process.env.ADAPTER === 'node';

// Comma-separated hostnames Vite may serve in dev, e.g. a tunnel domain.
// Leading dots allow subdomains: SEDARA_ALLOWED_HOSTS=.example.dev
const allowedHosts = process.env.SEDARA_ALLOWED_HOSTS?.split(',')
  .map((host) => host.trim())
  .filter(Boolean);

export default defineConfig({
  server: allowedHosts?.length ? { allowedHosts } : undefined,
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
