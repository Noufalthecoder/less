/** Removes hidden file data (EXIF, XMP, text comments, colour profiles) from an image before it leaves the device. */
export interface StrippedImage {
  blob: Blob;
  width: number;
  height: number;
}

export interface MetadataStripper {
  strip(source: Blob): Promise<StrippedImage>;
}

/**
 * Largest canvas we re-encode at; bigger scans are scaled down to fit. iPad Safari refuses canvases above
 * about 16.7 megapixels, so staying under that keeps the full-resolution copy working on every device.
 */
const MAX_PIXELS = 16_000_000;
const JPEG_QUALITY = 0.92;

/**
 * Real implementation: decode the picture and re-encode only its pixels through a canvas.
 * Rotation from EXIF is baked into the pixels, so the image looks the same without the tag.
 * JPEG and WebP keep their format; everything else (PNG, GIF first frame, SVG) becomes PNG.
 */
export class CanvasMetadataStripper implements MetadataStripper {
  async strip(source: Blob): Promise<StrippedImage> {
    const image = await decode(source);
    try {
      const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (image.width * image.height)));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const type = source.type === 'image/jpeg' || source.type === 'image/webp' ? source.type : 'image/png';
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('This browser cannot prepare images for upload');
      if (type === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(image.source, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, JPEG_QUALITY));
      if (!blob) throw new Error('This image could not be prepared for upload');
      return { blob, width, height };
    } finally {
      image.release();
    }
  }
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release(): void;
}

async function decode(blob: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === 'function' && blob.type !== 'image/svg+xml') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // fall through to the <img> path, which copes with more formats
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const width = img.naturalWidth || 1024;
    const height = img.naturalHeight || 1024;
    return { source: img, width, height, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('This file is not an image the browser can read');
  }
}
