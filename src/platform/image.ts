import { fitWithin } from '../core/slicing';

export const MAX_EDGE = 2000;

export interface PreparedImage {
  /** Downscaled, orientation-corrected JPEG; this is what gets saved. */
  blob: Blob;
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

/** Decode with EXIF orientation applied. Falls back to <img>, which also honours EXIF. */
async function decode(source: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(source);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Encoding failed'))),
      'image/jpeg',
      0.9,
    );
  });
}

/** Photo file -> oriented, downscaled (≤ MAX_EDGE) image ready to slice. */
export async function prepareImage(source: Blob): Promise<PreparedImage> {
  const decoded = await decode(source);
  const srcW = decoded instanceof HTMLImageElement ? decoded.naturalWidth : decoded.width;
  const srcH = decoded instanceof HTMLImageElement ? decoded.naturalHeight : decoded.height;
  const { w, h } = fitWithin(srcW, srcH, MAX_EDGE);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(decoded, 0, 0, w, h);
  if (!(decoded instanceof HTMLImageElement)) decoded.close();
  const blob = await canvasToBlob(canvas);
  const bitmap = await createImageBitmap(canvas);
  return { blob, bitmap, width: w, height: h };
}

/** Re-open a previously prepared (already oriented and downscaled) image. */
export async function openPrepared(blob: Blob): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(blob);
  return { blob, bitmap, width: bitmap.width, height: bitmap.height };
}
