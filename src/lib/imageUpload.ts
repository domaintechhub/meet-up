const ALLOWED_INPUT_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function encodeWithinLimit(
  img: HTMLImageElement,
  startMaxDim: number,
): Promise<Blob> {
  const attempts: Array<{ dim: number; quality: number }> = [
    { dim: startMaxDim, quality: 0.82 },
    { dim: Math.min(startMaxDim, 640), quality: 0.72 },
    { dim: 480, quality: 0.62 },
  ];

  for (const { dim, quality } of attempts) {
    const scale = Math.min(1, dim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    ctx.drawImage(img, 0, 0, width, height);

    const webpBlob = await canvasToBlob(canvas, 'image/webp', quality);
    if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size <= MAX_AVATAR_BYTES) {
      return webpBlob;
    }

    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
    if (jpegBlob && jpegBlob.size <= MAX_AVATAR_BYTES) {
      return jpegBlob;
    }
  }

  throw new Error('Photo could not be compressed under 2 MB. Please choose a smaller image.');
}

export async function compressProfilePhoto(file: File, maxDimension = 800): Promise<Blob> {
  if (!ALLOWED_INPUT_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is larger than 15 MB. Please pick a smaller photo.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read that image file.'));
      el.src = objectUrl;
    });

    return await encodeWithinLimit(img, maxDimension);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
