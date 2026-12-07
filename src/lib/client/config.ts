import { PUBLIC_FFMPEG_CORE_BASE, PUBLIC_GOOGLE_CLIENT_ID } from '$app/env/public';

const DEFAULT_FFMPEG_CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';

export const googleClientId = (PUBLIC_GOOGLE_CLIENT_ID ?? '').trim();

export const ffmpegCoreBase = (PUBLIC_FFMPEG_CORE_BASE ?? '').trim() || DEFAULT_FFMPEG_CORE;

export const driveEnabled = googleClientId.length > 0;
