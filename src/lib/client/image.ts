export const STRIPPABLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export type StrippedImage = {
  blob: Blob;
  type: 'image/jpeg' | 'image/png' | 'image/webp';
  extension: 'jpg' | 'png' | 'webp';
  width: number;
  height: number;
  beforeBytes: number;
  afterBytes: number;
};

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close()
    };
  }

  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('That image could not be decoded.');
  }

  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    cleanup: () => URL.revokeObjectURL(url)
  };
}

function inputType(file: File): StrippedImage['type'] | null {
  if (STRIPPABLE_TYPES.has(file.type)) return file.type as StrippedImage['type'];

  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg';
  return null;
}

function extensionFor(type: StrippedImage['type']): StrippedImage['extension'] {
  if (type === 'image/png') return 'png';
  if (type === 'image/webp') return 'webp';
  return 'jpg';
}

/** Redraws an image through a canvas so EXIF, GPS and camera metadata are dropped. */
export async function stripImageMetadata(file: File): Promise<StrippedImage> {
  const input = inputType(file);
  if (!input) throw new Error('Use a JPEG, PNG, or WebP image.');

  const decoded = await decodeImage(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not create a canvas.');

    if (input === 'image/jpeg') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('Could not re-encode the image.'))),
        input,
        input === 'image/png' ? undefined : 0.92
      );
    });

    return {
      blob,
      type: input,
      extension: extensionFor(input),
      width: decoded.width,
      height: decoded.height,
      beforeBytes: file.size,
      afterBytes: blob.size
    };
  } finally {
    decoded.cleanup();
  }
}
