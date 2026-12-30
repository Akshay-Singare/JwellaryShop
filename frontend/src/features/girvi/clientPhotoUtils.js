import { formatFileSize, optimizeImageForUpload } from '../../utils/imageOptimizer';

export { formatFileSize };

export async function compressClientPhoto(file, preset = 'client') {
  return optimizeImageForUpload(file, preset);
}

export function clientInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'GC';
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}
