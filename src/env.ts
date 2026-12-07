import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Declared environment variables (SvelteKit 3 style).
 * Both are optional: without them Sedara simply hides the related feature.
 */
export const variables = defineEnvVars({
  PUBLIC_GOOGLE_CLIENT_ID: {
    public: true,
    static: false,
    description:
      'Google OAuth client ID. Enables the optional "Save to Google Drive" tool (drive.file scope).',
    schema: (value) => (value ?? '').trim()
  },
  PUBLIC_FFMPEG_CORE_BASE: {
    public: true,
    static: false,
    description:
      'Base URL for the single-threaded ffmpeg core assets used by the client-side GIF converter.',
    schema: (value) => (value ?? '').trim()
  }
});
