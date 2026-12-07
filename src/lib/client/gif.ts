import { ffmpegCoreBase } from './config';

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

async function toBlobURL(url: string, mimeType: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load the ffmpeg core from ${url} (HTTP ${response.status}).`);
  }

  const buffer = await response.arrayBuffer();
  return URL.createObjectURL(new Blob([buffer], { type: mimeType }));
}

/**
 * Converts an X GIF (an MP4 loop) to a real .gif entirely in the browser.
 *
 * Uses the single-threaded @ffmpeg/core build, which works without
 * cross-origin isolation (no COOP/COEP headers required).
 */
export async function convertMp4ToGif(
  sourceUrl: string,
  options: ConvertOptions = {}
): Promise<Blob> {
  const { onProgress, signal, maxWidth = 480, fps = 15 } = options;

  if (signal?.aborted) {
    throw new DOMException('Conversion cancelled.', 'AbortError');
  }

  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const ffmpeg = new FFmpeg();
  const objectUrls: string[] = [];
  let aborted = false;

  const handleAbort = () => {
    aborted = true;
    try {
      ffmpeg.terminate();
    } catch {
      // already terminated
    }
  };
  signal?.addEventListener('abort', handleAbort, { once: true });

  const report = (ratio: number, message: string) => {
    onProgress?.({ ratio: Math.min(1, Math.max(0, ratio)), message });
  };

  try {
    report(0.02, 'Loading ffmpeg core…');

    const coreURL = await toBlobURL(`${ffmpegCoreBase}/ffmpeg-core.js`, 'text/javascript');
    objectUrls.push(coreURL);
    const wasmURL = await toBlobURL(`${ffmpegCoreBase}/ffmpeg-core.wasm`, 'application/wasm');
    objectUrls.push(wasmURL);

    ffmpeg.on('progress', ({ progress }) => {
      // Encoding occupies the last 85% of the bar.
      report(0.15 + Math.min(1, Math.max(0, progress)) * 0.85, 'Encoding GIF…');
    });

    await ffmpeg.load({ coreURL, wasmURL });
    if (aborted) throw new DOMException('Conversion cancelled.', 'AbortError');

    report(0.1, 'Fetching MP4…');
    const response = await fetch(sourceUrl);
    if (!response.ok) {
      throw new Error(`Could not fetch the MP4 (HTTP ${response.status}).`);
    }

    const source = new Uint8Array(await response.arrayBuffer());
    await ffmpeg.writeFile('input.mp4', source);
    if (aborted) throw new DOMException('Conversion cancelled.', 'AbortError');

    report(0.15, 'Building palette and encoding…');

    const filter = [
      `fps=${fps}`,
      `scale=${maxWidth}:-1:flags=lanczos`,
      'split[s0][s1]',
      '[s0]palettegen=max_colors=256:stats_mode=diff[p]',
      '[s1][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle'
    ].join(',');

    await ffmpeg.exec(['-i', 'input.mp4', '-vf', filter, '-loop', '0', 'out.gif']);
    if (aborted) throw new DOMException('Conversion cancelled.', 'AbortError');

    const output = await ffmpeg.readFile('out.gif');
    if (typeof output === 'string') {
      throw new Error('ffmpeg returned unexpected text output.');
    }

    report(1, 'Done');
    const bytes = new Uint8Array(output.byteLength);
    bytes.set(output);
    return new Blob([bytes.buffer], { type: 'image/gif' });
  } catch (error) {
    if (aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new DOMException('Conversion cancelled.', 'AbortError');
    }
    throw error;
  } finally {
    signal?.removeEventListener('abort', handleAbort);
    try {
      ffmpeg.terminate();
    } catch {
      // already terminated
    }
    for (const url of objectUrls) URL.revokeObjectURL(url);
  }
}
