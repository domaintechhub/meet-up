const IMAGE_EXTENSION_RE =
  /\.(jpe?g|pjpeg|png|webp|gif|bmp|avif|svg|ico|tiff?|heic|heif|jfif|apng|dng)$/i;
const HEIC_EXTENSION_RE = /\.(heic|heif|hif)$/i;
const HEIC_MIME_RE = /^image\/(heic|heif|heic-sequence|heif-sequence)$/i;
const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

export const ACCEPTED_IMAGE_TYPES =
  'image/*,.heic,.heif,.hif,.avif,.bmp,.tiff,.tif,.jfif,.svg,.webp,.png,.jpg,.jpeg,.gif,.ico,.apng';

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_UPLOAD_INPUT_BYTES = 20 * 1024 * 1024; // 20 MB

type DrawableSource = {
  drawable: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function readHeaderBytes(blob: Blob, length = 32): Promise<Uint8Array | null> {
  if (typeof blob.slice !== 'function') return null;
  try {
    const slice = blob.slice(0, length);
    if (typeof slice.arrayBuffer === 'function') {
      return new Uint8Array(await slice.arrayBuffer());
    }
    return await new Promise<Uint8Array | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(reader.result instanceof ArrayBuffer ? new Uint8Array(reader.result) : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsArrayBuffer(slice);
    });
  } catch {
    return null;
  }
}

function asciiAt(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end && i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function isHeicMagicBytes(bytes: Uint8Array | null): boolean {
  if (!bytes || bytes.length < 12) return false;
  if (asciiAt(bytes, 4, 8) !== 'ftyp') return false;
  const major = asciiAt(bytes, 8, 12).toLowerCase();
  if (HEIC_BRANDS.has(major)) return true;
  for (let offset = 16; offset + 4 <= bytes.length; offset += 4) {
    if (HEIC_BRANDS.has(asciiAt(bytes, offset, offset + 4).toLowerCase())) {
      return true;
    }
  }
  return false;
}

function isKnownImageMagicBytes(bytes: Uint8Array | null): boolean {
  if (!bytes || bytes.length < 4) return false;
  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true;
  // GIF
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return true;
  // BMP
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return true;
  // TIFF
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
    (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
  ) {
    return true;
  }
  // WebP (RIFF....WEBP)
  if (bytes.length >= 12 && asciiAt(bytes, 0, 4) === 'RIFF' && asciiAt(bytes, 8, 12) === 'WEBP') {
    return true;
  }
  // HEIC / HEIF / AVIF
  if (bytes.length >= 12 && asciiAt(bytes, 4, 8) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 12).toLowerCase();
    if (brand === 'avif' || brand === 'avis' || isHeicMagicBytes(bytes)) return true;
  }
  return false;
}

async function isHeicBlob(blob: Blob): Promise<boolean> {
  const mime = (blob.type || '').toLowerCase().trim();
  if (HEIC_MIME_RE.test(mime)) return true;
  if (typeof File !== 'undefined' && blob instanceof File && HEIC_EXTENSION_RE.test(blob.name)) {
    return true;
  }
  const header = await readHeaderBytes(blob);
  return isHeicMagicBytes(header);
}

async function isSupportedImageInput(file: Blob): Promise<boolean> {
  const mime = (file.type || '').toLowerCase().trim();
  if (mime.startsWith('image/')) {
    return true;
  }
  const hasGenericMime = !mime || mime === 'application/octet-stream';
  if (hasGenericMime) {
    if (typeof File !== 'undefined' && file instanceof File && IMAGE_EXTENSION_RE.test(file.name)) {
      return true;
    }
    const header = await readHeaderBytes(file);
    if (isKnownImageMagicBytes(header)) {
      return true;
    }
  }
  return false;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function decodeWithImageElement(blob: Blob): Promise<DrawableSource> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read that image file for WebP conversion.'));
      el.src = objectUrl;
    });
    return {
      drawable: img,
      width: img.naturalWidth || img.width || 0,
      height: img.naturalHeight || img.height || 0,
      cleanup: () => {
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

async function decodeDrawableSource(blob: Blob): Promise<DrawableSource> {
  // Prefer createImageBitmap with EXIF orientation when supported (skip SVG where some browsers return 0 size)
  const mime = (blob.type || '').toLowerCase();
  if (typeof createImageBitmap === 'function' && mime !== 'image/svg+xml') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          drawable: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => {
            bitmap.close?.();
          },
        };
      }
      bitmap.close?.();
    } catch {
      // Fall through to HTMLImageElement or HEIC decoder.
    }
  }
  return decodeWithImageElement(blob);
}

async function decodeAnyImageToDrawable(blob: Blob): Promise<DrawableSource> {
  try {
    return await decodeDrawableSource(blob);
  } catch (nativeErr) {
    if (await isHeicBlob(blob)) {
      const { heicTo } = await import('heic-to/csp');
      const decodedBlob = await heicTo({
        blob,
        type: 'image/png',
      });
      return await decodeDrawableSource(decodedBlob);
    }
    throw nativeErr;
  }
}

async function encodeWebpWithinLimit(
  source: DrawableSource,
  startMaxDim: number,
  maxBytes: number,
): Promise<Blob> {
  const sourceWidth = source.width || startMaxDim;
  const sourceHeight = source.height || startMaxDim;

  const attempts: Array<{ dim: number; quality: number }> = [
    { dim: startMaxDim, quality: 0.85 },
    { dim: startMaxDim, quality: 0.72 },
    { dim: Math.min(startMaxDim, 640), quality: 0.68 },
    { dim: 480, quality: 0.58 },
    { dim: 360, quality: 0.5 },
  ];

  for (const { dim, quality } of attempts) {
    const scale = Math.min(1, dim / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    ctx.clearRect?.(0, 0, width, height);
    ctx.drawImage(source.drawable, 0, 0, width, height);

    const webpBlob = await canvasToBlob(canvas, 'image/webp', quality);
    if (!webpBlob || webpBlob.type !== 'image/webp') {
      throw new Error('WebP image conversion is not supported in this browser.');
    }
    if (webpBlob.size <= maxBytes) {
      return webpBlob;
    }
  }

  throw new Error('Image could not be converted to WebP under 2 MB. Please choose a smaller image.');
}

export async function convertImageToWebp(
  file: Blob,
  maxDimension = 800,
  maxBytes = MAX_AVATAR_BYTES,
): Promise<Blob> {
  if (!(await isSupportedImageInput(file))) {
    throw new Error('Please choose an image file to convert to WebP.');
  }
  if (file.size > MAX_UPLOAD_INPUT_BYTES) {
    throw new Error('Image is larger than 20 MB. Please pick a smaller image.');
  }

  const source = await decodeAnyImageToDrawable(file);
  try {
    return await encodeWebpWithinLimit(source, maxDimension, maxBytes);
  } finally {
    source.cleanup();
  }
}

export async function ensureWebpImage(
  blob: Blob,
  maxDimension = 1200,
  maxBytes = MAX_AVATAR_BYTES,
): Promise<Blob> {
  if (blob.type.toLowerCase() === 'image/webp' && blob.size <= maxBytes) {
    return blob;
  }
  return convertImageToWebp(blob, maxDimension, maxBytes);
}

export async function compressProfilePhoto(file: File, maxDimension = 800): Promise<Blob> {
  return convertImageToWebp(file, maxDimension, MAX_AVATAR_BYTES);
}
