import { zip, type Zippable } from 'fflate';
import { downloadBlob, downloadHref } from './download';

export type ZipMedia = {
  url: string;
  filename: string;
};

export type ZipProgress = {
  completed: number;
  total: number;
};

async function fetchMedia(entry: ZipMedia): Promise<Uint8Array> {
  const response = await fetch(downloadHref(entry.url, entry.filename));
  if (!response.ok) {
    throw new Error(`Could not download ${entry.filename} (HTTP ${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

function uniqueName(files: Zippable, filename: string): string {
  if (!(filename in files)) return filename;

  const dot = filename.lastIndexOf('.');
  const base = dot > 0 ? filename.slice(0, dot) : filename;
  const extension = dot > 0 ? filename.slice(dot) : '';

  let counter = 2;
  let candidate = `${base}-${counter}${extension}`;
  while (candidate in files) {
    counter += 1;
    candidate = `${base}-${counter}${extension}`;
  }
  return candidate;
}

/** Fetches media through the streaming proxy and packs it into a ZIP in the browser. */
export async function downloadMediaZip(
  entries: ZipMedia[],
  filename: string,
  onProgress?: (progress: ZipProgress) => void
): Promise<void> {
  if (entries.length === 0) throw new Error('There is no media to pack.');

  const files: Zippable = {};
  let completed = 0;
  onProgress?.({ completed, total: entries.length });

  for (const entry of entries) {
    const bytes = await fetchMedia(entry);
    files[uniqueName(files, entry.filename)] = bytes;
    completed += 1;
    onProgress?.({ completed, total: entries.length });
  }

  const packed = await new Promise<Uint8Array>((resolve, reject) => {
    zip(files, { level: 0 }, (error, data) => {
      if (error) reject(error);
      else resolve(data);
    });
  });

  downloadBlob(new Blob([packed.buffer as ArrayBuffer], { type: 'application/zip' }), filename);
}
