const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB input before compression
const MAX_DIMENSION_PX = 960;
const TARGET_DATA_URL_MAX_CHARS = 180000; // ~130 KB encoded, safe inside 1 MB Firestore docs

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode selected image.'));
    };
    img.src = objectUrl;
  });
}

function readFileFallback(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadAdminImage(
  file: File,
  _adminToken?: string,
  onProgress?: (percent: number) => void,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WebP, GIF) are allowed.');
  }
  if (file.size >= MAX_FILE_SIZE_BYTES) {
    throw new Error('Image size must be under 8 MB.');
  }

  onProgress?.(25);

  if (file.type === 'image/gif' && file.size <= 120 * 1024) {
    const raw = await readFileFallback(file);
    onProgress?.(100);
    return raw;
  }

  const img = await loadImageElement(file);
  onProgress?.(55);

  const scale = Math.min(
    1,
    MAX_DIMENSION_PX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
  );
  const width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 800) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image processing.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  while (dataUrl.length > TARGET_DATA_URL_MAX_CHARS && quality > 0.4) {
    quality -= 0.12;
    const next = canvas.toDataURL('image/jpeg', quality);
    if (next.length < dataUrl.length) {
      dataUrl = next;
    } else {
      break;
    }
  }

  onProgress?.(100);
  return dataUrl;
}
