const MAX_INPUT_BYTES = 25 * 1024 * 1024; // Accept up to 25 MB raw iPhone photos

export const IMAGE_PRESETS = {
  client: { maxDimension: 420, quality: 0.8, fileName: 'client-photo.jpg' },
  item: { maxDimension: 960, quality: 0.84, fileName: 'item-photo.jpg' },
  gallery: { maxDimension: 1280, quality: 0.85, fileName: 'jewellery-photo.jpg' },
};

const SUPPORTED_IMAGE_RE = /^image\/(jpeg|jpg|png|webp|heic|heif)$/i;
const HEIC_EXT_RE = /\.(heic|heif)$/i;

export function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Decodes and hardware-resizes an image (supports iPhone HEIC/HEIF on iOS Safari,
 * preserves EXIF orientation via imageOrientation: 'from-image', and minimizes RAM).
 */
async function decodeImage(file, maxDimension) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      return { source: bitmap, width, height, close: () => bitmap.close?.() };
    } catch {
      // Fallback to <img> element below if browser lacks bitmap options
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read this image. On non-Safari browsers, please convert HEIC to JPG first.'));
      el.src = objectUrl;
    });
    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    return {
      source: img,
      width,
      height,
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Optimizes an image entirely inside the browser (zero external API calls,
 * private & fast even on iPhones). Returns { file, originalBytes, compressedBytes, width, height }.
 */
export async function optimizeImageForUpload(file, presetName = 'item') {
  if (!file) throw new Error('No image selected.');

  const isSupportedType =
    !file.type || SUPPORTED_IMAGE_RE.test(file.type) || HEIC_EXT_RE.test(file.name || '');
  if (!isSupportedType) {
    throw new Error('Please choose a JPG, PNG, WebP, or iPhone HEIC photo.');
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Selected photo is larger than 25 MB. Please choose a smaller photo.');
  }

  const preset = IMAGE_PRESETS[presetName] || IMAGE_PRESETS.item;
  const decoded = await decodeImage(file, preset.maxDimension);

  try {
    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image resizing is not supported on this browser.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, decoded.width, decoded.height);
    ctx.drawImage(decoded.source, 0, 0, decoded.width, decoded.height);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', preset.quality)
    );
    if (!blob) throw new Error('Failed to resize image.');

    const optimizedFile = new File([blob], preset.fileName, { type: 'image/jpeg' });
    return {
      file: optimizedFile,
      originalBytes: file.size,
      compressedBytes: optimizedFile.size,
      width: decoded.width,
      height: decoded.height,
    };
  } finally {
    decoded.close();
  }
}
