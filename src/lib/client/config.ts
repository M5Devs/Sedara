import { PUBLIC_GOOGLE_CLIENT_ID } from '$app/env/public';

export const googleClientId = (PUBLIC_GOOGLE_CLIENT_ID ?? '').trim();

export const driveEnabled = googleClientId.length > 0;
