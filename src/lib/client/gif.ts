import { GIFEncoder, applyPalette, quantize } from 'gifenc';

export type GifProgress = {
  ratio: number;
  message: string;
};

export type ConvertOptions = {
  onProgress?: (progress: GifProgress) => void;
  signal?: AbortSignal;
  maxWidth?: number;
  fps?: number;
};

const DEFAULT_MAX_WIDTH = 480;
const DEFAULT_FPS = 15;

function abortError(): DOMException {
  return new DOMException('Conversion cancelled.', 'AbortError');
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError();
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function waitForEvent(
  video: HTMLVideoElement,
  event: 'loadeddata' | 'seeked',
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener(event, onEvent);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };
    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('The browser could not decode this MP4.'));
    };
    const onAbort = () => {
      cleanup();
      reject(abortError());
    };

    video.addEventListener(event, onEvent, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function seekTo(video: HTMLVideoElement, time: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (Math.abs(video.currentTime - time) < 1e-4) {
      resolve();
      return;
    }

    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('The browser could not decode this MP4.'));
    };
    const onAbort = () => {
      cleanup();
      reject(abortError());
    };

    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      video.currentTime = time;
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

/**
 * Converts an X GIF (a silent MP4 loop) into a real .gif in the browser.
 *
 * Frames are sampled by seeking through the video at `fps`, drawn onto a
 * canvas capped at `maxWidth`, and encoded with gifenc. No WASM and no CDN
 * downloads are involved.
 */
export async function convertMp4ToGif(
  sourceUrl: string,
  options: ConvertOptions = {}
): Promise<Blob> {
  const {
    onProgress,
    signal,
    maxWidth = DEFAULT_MAX_WIDTH,
    fps = DEFAULT_FPS
  } = options;

  const frameDelay = Math.max(20, Math.round(1000 / fps));
  const report = (ratio: number, message: string) => {
    onProgress?.({ ratio: Math.min(1, Math.max(0, ratio)), message });
  };

  throwIfAborted(signal);

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  let objectUrl: string | null = null;

  try {
    report(0.02, 'Fetching MP4…');
    const response = await fetch(sourceUrl, { signal });
    if (!response.ok) {
      throw new Error(`Could not fetch the MP4 (HTTP ${response.status}).`);
    }

    const source = await response.blob();
    throwIfAborted(signal);

    objectUrl = URL.createObjectURL(source);
    video.src = objectUrl;

    report(0.06, 'Reading video metadata…');
    await waitForEvent(video, 'loadeddata', signal);
    throwIfAborted(signal);

    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    if (!sourceWidth || !sourceHeight) {
      throw new Error('The MP4 has no video track.');
    }
    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error('The MP4 duration is unknown.');
    }

    const width = Math.max(1, Math.min(maxWidth, sourceWidth));
    const height = Math.max(1, Math.round((sourceHeight / sourceWidth) * width));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new Error('Canvas 2D is not available in this browser.');
    }

    const totalFrames = Math.max(1, Math.ceil(video.duration * fps));
    const lastFrameTime = Math.max(0, video.duration - 0.05);
    const encoder = GIFEncoder();

    for (let frame = 0; frame < totalFrames; frame += 1) {
      throwIfAborted(signal);

      await seekTo(video, Math.min(frame / fps, lastFrameTime), signal);
      throwIfAborted(signal);

      context.drawImage(video, 0, 0, width, height);
      const { data } = context.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      const index = applyPalette(data, palette);

      encoder.writeFrame(index, width, height, {
        palette,
        delay: frameDelay,
        ...(frame === 0 ? { repeat: 0 } : {})
      });

      report(
        0.08 + ((frame + 1) / totalFrames) * 0.88,
        `Encoding frame ${frame + 1} of ${totalFrames}…`
      );
      await yieldToEventLoop();
    }

    throwIfAborted(signal);
    report(0.98, 'Finalizing GIF…');
    encoder.finish();

    const bytes = encoder.bytes();
    report(1, 'Done');
    return new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' });
  } catch (error) {
    if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw abortError();
    }
    throw error;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
