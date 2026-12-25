// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  compressProfilePhoto,
  convertImageToWebp,
  ensureWebpImage,
  imageExtensionForMime,
  MAX_AVATAR_BYTES,
} from './imageUpload';
import { uploadProfilePhoto } from './dataService';

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

describe('imageUpload WebP conversion', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;
  const originalImage = globalThis.Image;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToBlob = HTMLCanvasElement.prototype.toBlob;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-image');
    URL.revokeObjectURL = vi.fn();

    globalThis.Image = class MockImage {
      naturalWidth = 1600;
      naturalHeight = 1200;
      width = 1600;
      height = 1200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_value: string) {
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    } as unknown as typeof Image;

    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      drawImage: vi.fn(),
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    HTMLCanvasElement.prototype.toBlob = vi.fn((callback: BlobCallback, type?: string) => {
      callback(new Blob(['webp-bytes'], { type: type || 'image/webp' }));
    }) as unknown as typeof HTMLCanvasElement.prototype.toBlob;
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    globalThis.Image = originalImage;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
    vi.restoreAllMocks();
  });

  it('converts PNG, JPEG, GIF, SVG, and extension-based image files into image/webp', async () => {
    const inputs = [
      new File(['png'], 'photo.png', { type: 'image/png' }),
      new File(['jpg'], 'photo.jpg', { type: 'image/jpeg' }),
      new File(['gif'], 'anim.gif', { type: 'image/gif' }),
      new File(['svg'], 'icon.svg', { type: 'image/svg+xml' }),
      new File(['raw'], 'camera-shot.avif', { type: '' }),
    ];

    for (const file of inputs) {
      const converted = await compressProfilePhoto(file, 800);
      expect(converted.type).toBe('image/webp');
    }

    expect(HTMLCanvasElement.prototype.toBlob).toHaveBeenCalled();
    for (const call of vi.mocked(HTMLCanvasElement.prototype.toBlob).mock.calls) {
      expect(call[1]).toBe('image/webp');
    }
  });

  it('steps down quality/dimensions until WebP output fits under MAX_AVATAR_BYTES', async () => {
    let attempt = 0;
    HTMLCanvasElement.prototype.toBlob = vi.fn((callback: BlobCallback, type?: string) => {
      attempt += 1;
      const size = attempt === 1 ? MAX_AVATAR_BYTES + 100 : 1024;
      callback(new Blob([new Uint8Array(size)], { type: type || 'image/webp' }));
    }) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    const result = await convertImageToWebp(new File(['big'], 'big.png', { type: 'image/png' }), 800);
    expect(result.type).toBe('image/webp');
    expect(result.size).toBeLessThanOrEqual(MAX_AVATAR_BYTES);
    expect(attempt).toBe(2);
  });

  it('falls back to JPEG (with white background) when WebP encoding is unsupported (e.g. iOS Safari)', async () => {
    const fillRect = vi.fn();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      drawImage: vi.fn(),
      fillRect,
      clearRect: vi.fn(),
      fillStyle: '',
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    HTMLCanvasElement.prototype.toBlob = vi.fn((callback: BlobCallback, type?: string) => {
      if (type === 'image/webp') {
        callback(new Blob(['png-fallback'], { type: 'image/png' }));
        return;
      }
      callback(new Blob(['jpeg-bytes'], { type: type || 'image/jpeg' }));
    }) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    const result = await convertImageToWebp(new File(['img'], 'photo.png', { type: 'image/png' }));
    expect(result.type).toBe('image/jpeg');
    expect(fillRect).toHaveBeenCalledTimes(1);
    expect(imageExtensionForMime(result.type)).toBe('jpg');
  });

  it('falls back to PNG when neither WebP nor JPEG encoding is returned', async () => {
    HTMLCanvasElement.prototype.toBlob = vi.fn((callback: BlobCallback) => {
      callback(new Blob(['png-bytes'], { type: 'image/png' }));
    }) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    const result = await convertImageToWebp(new File(['img'], 'photo.bmp', { type: 'image/bmp' }));
    expect(result.type).toBe('image/png');
    expect(imageExtensionForMime(result.type)).toBe('png');
  });

  it('rejects non-image uploads', async () => {
    const pdf = new File(['%PDF'], 'document.pdf', { type: 'application/pdf' });
    await expect(compressProfilePhoto(pdf)).rejects.toThrow(/image file/i);
  });

  it('ensureWebpImage converts non-WebP blobs and keeps small WebP blobs untouched', async () => {
    const pngBlob = new Blob(['png-data'], { type: 'image/png' });
    const converted = await ensureWebpImage(pngBlob);
    expect(converted.type).toBe('image/webp');

    const smallWebp = new Blob(['already-webp'], { type: 'image/webp' });
    const passthrough = await ensureWebpImage(smallWebp);
    expect(passthrough).toBe(smallWebp);
  });

  it('uploadProfilePhoto converts non-WebP blobs to WebP data URLs in local mode', async () => {
    const jpgBlob = new Blob(['jpeg-data'], { type: 'image/jpeg' });
    const dataUrl = await uploadProfilePhoto(jpgBlob);
    expect(dataUrl.startsWith('data:image/webp;base64,')).toBe(true);
  });

  it('accepts application/octet-stream files with image extensions or recognized image magic bytes', async () => {
    const octetPng = new File([new Uint8Array([1, 2, 3])], 'photo.png', {
      type: 'application/octet-stream',
    });
    const convertedExt = await compressProfilePhoto(octetPng, 800);
    expect(convertedExt.type).toBe('image/webp');

    const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const noNameJpeg = new Blob([jpegHeader], { type: '' });
    const convertedMagic = await convertImageToWebp(noNameJpeg, 800);
    expect(convertedMagic.type).toBe('image/webp');

    const icoHeader = new Uint8Array([0x00, 0x00, 0x01, 0x00, 0x01, 0x00]);
    const noNameIco = new Blob([icoHeader], { type: '' });
    expect((await convertImageToWebp(noNameIco, 800)).type).toBe('image/webp');

    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const noNameSvg = new Blob([svgBytes], { type: '' });
    expect((await convertImageToWebp(noNameSvg, 800)).type).toBe('image/webp');
  });

  it('falls back to heic-to decoder for HEIC photos when native decoding fails', async () => {
    vi.doMock('heic-to/csp', () => ({
      heicTo: vi.fn(async () => new Blob(['decoded-png'], { type: 'image/png' })),
    }));

    let loadAttempt = 0;
    globalThis.Image = class MockHeicImage {
      naturalWidth = 1200;
      naturalHeight = 900;
      width = 1200;
      height = 900;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_value: string) {
        loadAttempt += 1;
        queueMicrotask(() => {
          if (loadAttempt === 1) {
            this.onerror?.();
          } else {
            this.onload?.();
          }
        });
      }
    } as unknown as typeof Image;

    const heicFile = new File(['heic-bytes'], 'IMG_1038.HEIC', { type: 'image/heic' });
    const converted = await compressProfilePhoto(heicFile, 800);
    expect(converted.type).toBe('image/webp');
    expect(loadAttempt).toBe(2);
    vi.doUnmock('heic-to/csp');
  });
});
