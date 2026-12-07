import { environment } from '../../../../environments/environment';

/**
 * Resolves a photo URL stored in the CV into a browser-loadable image source.
 * Handles data URLs, full URLs (http/https), blob URLs, relative backend uploads (/uploads/...),
 * and relative frontend assets (/assets/..., /sample-photo.jpeg).
 */
export function resolvePhotoUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/uploads/')) {
    const api = environment.apiUrl || '';
    const host = api.replace(/\/api\/?$/, '');
    return `${host}${trimmed}`;
  }
  return trimmed;
}


/** The largest photo the editor accepts, before any processing. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

/** The longest edge of the stored photo, in pixels. */
export const PHOTO_MAX_EDGE = 600;

/** JPEG/WebP quality of the re-encoded photo. */
export const PHOTO_QUALITY = 0.85;

/** The file types the editor accepts. */
export const PHOTO_ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** The file input's accept attribute. */
export function photoAcceptAttribute(): string {
  return '.jpg,.jpeg,.png,.webp';
}

/** Human-readable reason a file was rejected, or null when it is acceptable. */
export function validatePhotoFile(file: File): string | null {
  if (!(PHOTO_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return 'Choose a JPEG, PNG or WebP image.';
  }
  if (file.size === 0) return 'That file is empty.';
  if (file.size > PHOTO_MAX_BYTES) {
    return 'That image is larger than 5 MB. Please choose a smaller one.';
  }
  return null;
}

/**
 * The mime the photo is re-encoded to: WebP when the browser can encode it,
 * JPEG everywhere else.
 *
 * Probed through a real canvas rather than a capability string, because the
 * only honest way to know what `toBlob` will produce is to ask it.
 */
export function photoOutputMime(): string {
  if (typeof document === 'undefined') return 'image/jpeg';
  const canvas = document.createElement('canvas');
  if (!canvas || typeof canvas.getContext !== 'function') return 'image/jpeg';
  try {
    const probe = canvas.toDataURL('image/webp');
    return probe.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  } catch {
    return 'image/jpeg';
  }
}

/** The square source rect, in image pixels, that the cropper shows. */
export interface SquareCrop {
  sx: number;
  sy: number;
  side: number;
}

/**
 * Maps the cropper's view onto the image.
 *
 * The cropper shows a square frame of `frameSide` CSS pixels. The image is
 * scaled so its shorter edge fills the frame, `zoom` multiplies that scale,
 * and the offsets (in frame pixels) shift the image under the frame. The
 * returned rect is clamped so the crop always stays inside the image, which
 * is what keeps the frame covered at every zoom level.
 */
export function squareCropSource(
  width: number,
  height: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
  frameSide: number
): SquareCrop {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const safeZoom = Math.max(1, zoom);
  const frame = Math.max(1, frameSide);

  // Displayed scale: the shorter edge times the zoom.
  const scale = (safeZoom * frame) / Math.min(safeWidth, safeHeight);
  const displayedWidth = safeWidth * scale;
  const displayedHeight = safeHeight * scale;

  // Clamp the offsets so the image always covers the frame.
  const clampedX = Math.min(0, Math.max(frame - displayedWidth, offsetX));
  const clampedY = Math.min(0, Math.max(frame - displayedHeight, offsetY));

  const side = frame / scale;
  return {
    sx: Math.min(safeWidth - side, Math.max(0, -clampedX / scale)),
    sy: Math.min(safeHeight - side, Math.max(0, -clampedY / scale)),
    side: Math.min(side, safeWidth, safeHeight)
  };
}

export interface ProcessedPhoto {
  blob: Blob;
  width: number;
  height: number;
  mime: string;
}

/**
 * Re-encodes a photo file through a canvas: applies the square crop, caps
 * the longest edge, strips EXIF, and returns the result as a Blob.
 *
 * The crop rect comes from `squareCropSource`; the caller owns the cropper
 * state. A browser without canvas support cannot run this at all, and the
 * caller is expected to surface the failure rather than upload the original.
 */
export async function processPhotoFile(file: File, crop: SquareCrop): Promise<ProcessedPhoto> {
  if (typeof createImageBitmap !== 'undefined') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return await drawCroppedSquare(bitmap, crop);
    } catch {
      // Fall through to the HTMLImageElement path below.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    return await drawCroppedSquare(image, crop);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be read.'));
    image.src = url;
  });
}

async function drawCroppedSquare(
  source: CanvasImageSource & { width: number; height: number },
  crop: SquareCrop
): Promise<ProcessedPhoto> {
  if (typeof document === 'undefined') throw new Error('Canvas is not available.');

  const side = Math.max(1, Math.round(crop.side));
  const edge = Math.min(PHOTO_MAX_EDGE, side);
  const canvas = document.createElement('canvas');
  canvas.width = edge;
  canvas.height = edge;

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available.');

  context.drawImage(source, crop.sx, crop.sy, crop.side, crop.side, 0, 0, edge, edge);

  const mime = photoOutputMime();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, PHOTO_QUALITY)
  );
  if (blob) return { blob, width: edge, height: edge, mime };

  // A browser that cannot encode the preferred type still gets a usable file.
  const fallback = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY));
  if (fallback) return { blob: fallback, width: edge, height: edge, mime: 'image/jpeg' };

  throw new Error('The image could not be encoded.');
}
