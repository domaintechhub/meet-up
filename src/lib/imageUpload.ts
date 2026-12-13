const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|bmp|avif|svg|ico|tiff?|heic|heif|jfif)$/i;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_UPLOAD_INPUT_BYTES = 20 * 1024 * 1024; // 20 MB

function isSupportedImageInput(file: Blob): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  if (mime.startsWith('image/')) {
    return true;
  }
  if (!mime && typeof File !== 'undefined' && file instanceof File) {
    return IMAGE_EXTENSION_RE.test(file.name);
  }
  return false;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function encodeWebpWithinLimit(
  img: HTMLImageElement,
  startMaxDim: number,
  maxBytes: number,
): Promise<Blob> {
  const sourceWidth = img.naturalWidth || img.width || startMaxDim;
  const sourceHeight = img.naturalHeight || img.height || startMaxDim;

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

    ctx.drawImage(img, 0, 0, width, height);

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
  if (!isSupportedImageInput(file)) {
    throw new Error('Please choose an image file to convert to WebP.');
  }
  if (file.size > MAX_UPLOAD_INPUT_BYTES) {
    throw new Error('Image is larger than 20 MB. Please pick a smaller image.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read that image file for WebP conversion.'));
      el.src = objectUrl;
    });

    return await encodeWebpWithinLimit(img, maxDimension, maxBytes);
  } finally {
    URL.revokeObjectURL(objectUrl);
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
