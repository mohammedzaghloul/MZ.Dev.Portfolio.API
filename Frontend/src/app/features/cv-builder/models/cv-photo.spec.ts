import { describe, expect, it } from 'vitest';
import {
  PHOTO_MAX_BYTES,
  PHOTO_MAX_EDGE,
  PHOTO_QUALITY,
  PHOTO_ACCEPTED_TYPES,
  photoAcceptAttribute,
  validatePhotoFile,
  photoOutputMime,
  squareCropSource,
  processPhotoFile,
  resolvePhotoUrl
} from './cv-photo';

describe('cv-photo utilities', () => {
  describe('constants', () => {
    it('PHOTO_MAX_BYTES is 5 MB', () => {
      expect(PHOTO_MAX_BYTES).toBe(5 * 1024 * 1024);
    });

    it('PHOTO_MAX_EDGE is 600', () => {
      expect(PHOTO_MAX_EDGE).toBe(600);
    });

    it('PHOTO_QUALITY is 0.85', () => {
      expect(PHOTO_QUALITY).toBe(0.85);
    });

    it('PHOTO_ACCEPTED_TYPES includes jpeg, png, webp', () => {
      expect(PHOTO_ACCEPTED_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    });

    it('photoAcceptAttribute returns correct string', () => {
      expect(photoAcceptAttribute()).toBe('.jpg,.jpeg,.png,.webp');
    });
  });

  describe('validatePhotoFile', () => {
    it('returns null for valid JPEG', () => {
      const file = new File([''], 'test.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: 1024 });
      expect(validatePhotoFile(file)).toBeNull();
    });

    it('returns null for valid PNG', () => {
      const file = new File([''], 'test.png', { type: 'image/png' });
      Object.defineProperty(file, 'size', { value: 1024 });
      expect(validatePhotoFile(file)).toBeNull();
    });

    it('returns null for valid WebP', () => {
      const file = new File([''], 'test.webp', { type: 'image/webp' });
      Object.defineProperty(file, 'size', { value: 1024 });
      expect(validatePhotoFile(file)).toBeNull();
    });

    it('rejects unsupported type', () => {
      const file = new File([''], 'test.gif', { type: 'image/gif' });
      Object.defineProperty(file, 'size', { value: 1024 });
      expect(validatePhotoFile(file)).toBe('Choose a JPEG, PNG or WebP image.');
    });

    it('rejects empty file', () => {
      const file = new File([''], 'test.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: 0 });
      expect(validatePhotoFile(file)).toBe('That file is empty.');
    });

    it('rejects file over 5 MB', () => {
      const file = new File([''], 'test.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: PHOTO_MAX_BYTES + 1 });
      expect(validatePhotoFile(file)).toBe('That image is larger than 5 MB. Please choose a smaller one.');
    });
  });

  describe('photoOutputMime', () => {
    it('returns a string (WebP or JPEG)', () => {
      const mime = photoOutputMime();
      expect(typeof mime).toBe('string');
      expect(['image/webp', 'image/jpeg']).toContain(mime);
    });
  });

  describe('squareCropSource', () => {
    it('returns a centered square for square images', () => {
      const crop = squareCropSource(100, 100, 1, 0, 0, 200);
      expect(crop.side).toBe(100);
      expect(crop.sx).toBe(0);
      expect(crop.sy).toBe(0);
    });

    it('returns correct crop for landscape image (width > height)', () => {
      // Image 200x100, frame 200, zoom 1 -> scale = 200/100 = 2, displayed 400x200
      // No offset -> image is left-aligned (clampedX=0), so sx=0
      const crop = squareCropSource(200, 100, 1, 0, 0, 200);
      expect(crop.side).toBe(100); // min(200, 100)
      expect(crop.sy).toBe(0);
      expect(crop.sx).toBe(0);
    });

    it('returns correct crop for portrait image (height > width)', () => {
      const crop = squareCropSource(100, 200, 1, 0, 0, 200);
      expect(crop.side).toBe(100);
      expect(crop.sx).toBe(0);
      // displayedHeight = 200 * 2 = 400, frame = 200, clampedY = 0
      // sy = Math.min(200 - 100, Math.max(0, -0/2)) = Math.min(100, 0) = 0
      expect(crop.sy).toBe(0);
    });

    it('clamps offsets so crop stays inside image', () => {
      // Landscape 200x100, zoom 1, any positive offset is clamped to 0 (leftmost)
      // displayedWidth = 400, frame = 200 -> clamp range is [-200, 0]
      const crop = squareCropSource(200, 100, 1, 500, 0, 200);
      expect(crop.sx).toBe(0); // clamped to leftmost
    });

    it('scales side with zoom', () => {
      const crop = squareCropSource(100, 100, 2, 0, 0, 200);
      // zoom 2 -> frame effective = 200 * 2 = 400, scale = 400/100 = 4
      // side = frame / scale = 200 / 4 = 50 (but clamped to image size)
      expect(crop.side).toBe(50);
    });
  });

  describe('resolvePhotoUrl', () => {
    it('returns empty string for null or empty input', () => {
      expect(resolvePhotoUrl(null)).toBe('');
      expect(resolvePhotoUrl('')).toBe('');
      expect(resolvePhotoUrl('   ')).toBe('');
    });

    it('returns data URLs as is', () => {
      const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA';
      expect(resolvePhotoUrl(dataUrl)).toBe(dataUrl);
    });

    it('returns http and https URLs as is', () => {
      expect(resolvePhotoUrl('http://example.com/img.jpg')).toBe('http://example.com/img.jpg');
      expect(resolvePhotoUrl('https://example.com/img.jpg')).toBe('https://example.com/img.jpg');
    });

    it('returns relative assets as is', () => {
      expect(resolvePhotoUrl('/sample-photo.jpeg')).toBe('/sample-photo.jpeg');
    });

    it('resolves /uploads/ relative paths to backend host', () => {
      const resolved = resolvePhotoUrl('/uploads/photos/my-photo.webp');
      expect(resolved).toContain('/uploads/photos/my-photo.webp');
      expect(resolved.startsWith('http')).toBe(true);
    });
  });

  // Note: processPhotoFile tests require a real canvas environment
  // which is not available in the unit test runner. These are tested
  // in the e2e suite.
});