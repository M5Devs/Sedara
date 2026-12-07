import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Declared environment variables (SvelteKit 3 style).
 * The variable is optional: without it Sedara simply hides the related feature.
 */
export const variables = defineEnvVars({
  PUBLIC_GOOGLE_CLIENT_ID: {
    public: true,
    static: false,
    description:
      'Google OAuth client ID. Enables the optional "Save to Google Drive" tool (drive.file scope).',
    schema: (value) => (value ?? '').trim()
  }
});
