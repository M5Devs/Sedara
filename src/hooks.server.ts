import type { Handle } from '@sveltejs/kit/hooks';

/**
 * Baseline hardening. No CSP here on purpose: the GIF converter loads
 * ffmpeg.wasm from a CDN and Drive sign-in loads Google Identity Services,
 * so a strict policy would need careful per-deployment tuning.
 */
export const handle: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);

  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('x-frame-options', 'DENY');
  response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');

  return response;
};
