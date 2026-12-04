function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

export async function compressProfilePhoto(file: File, maxDimension = 800): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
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

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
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

    const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.82);
    if (webpBlob && webpBlob.type === 'image/webp') {
      return webpBlob;
    }

    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.84);
    if (jpegBlob) {
      return jpegBlob;
    }

    throw new Error('Could not encode compressed image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
