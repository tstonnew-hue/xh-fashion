const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadAdminImage(
  file: File,
  adminToken: string,
  onProgress?: (percent: number) => void,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WebP, GIF) are allowed.');
  }
  if (file.size >= MAX_FILE_SIZE_BYTES) {
    throw new Error('Image size must be under 5 MB.');
  }

  onProgress?.(25);
  const dataUrl = await readFileAsDataUrl(file);
  onProgress?.(60);

  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ dataUrl }),
  });

  const payload = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !payload.url) {
    throw new Error(payload.error || 'Image upload failed.');
  }

  onProgress?.(100);
  return payload.url;
}
