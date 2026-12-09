/**
 * Compresses an uploaded image file on the client via Canvas so it fits safely
 * inside Firestore document string boundaries (< 160 KB) with crisp boutique quality.
 */
export async function compressImageFile(file: File, maxDimension = 960, maxChars = 155000): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to prepare image canvas for upload.');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const qualities = [0.82, 0.7, 0.58, 0.45];
  for (const q of qualities) {
    const webp = canvas.toDataURL('image/webp', q);
    if (webp.length <= maxChars) return webp;
    const jpeg = canvas.toDataURL('image/jpeg', q);
    if (jpeg.length <= maxChars) return jpeg;
  }

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = Math.max(1, Math.round(targetWidth * 0.65));
  smallCanvas.height = Math.max(1, Math.round(targetHeight * 0.65));
  const smallCtx = smallCanvas.getContext('2d');
  if (!smallCtx) {
    throw new Error('Image is too large to process.');
  }
  smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
  const fallback = smallCanvas.toDataURL('image/jpeg', 0.6);
  if (fallback.length > maxChars) {
    throw new Error('Image file is too detailed; please choose a smaller photo under 5MB.');
  }
  return fallback;
}
