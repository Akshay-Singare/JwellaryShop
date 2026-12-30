import { useEffect, useState } from 'react';
import { api } from '../../../api';
import { compressClientPhoto, formatFileSize } from '../clientPhotoUtils';

/**
 * Reusable photo picker for the pledged gold/silver ornament (stored under public/items/).
 */
export default function GirviItemPhotoPicker({
  girviId,
  hasExistingPhoto,
  previewUrl,
  onSelectCompressed,
  onRemove,
  onError,
}) {
  const [existingUrl, setExistingUrl] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [sizeInfo, setSizeInfo] = useState('');

  useEffect(() => {
    if (previewUrl || !girviId || !hasExistingPhoto) return undefined;
    let cancelled = false;
    let localUrl = '';
    api
      .fetchGirviItemPhotoBlob(girviId)
      .then((blob) => {
        if (cancelled || !blob) return;
        localUrl = URL.createObjectURL(blob);
        setExistingUrl(localUrl);
      })
      .catch(() => {
        if (!cancelled) setExistingUrl('');
      });

    return () => {
      cancelled = true;
      if (localUrl) URL.revokeObjectURL(localUrl);
      setExistingUrl('');
    };
  }, [girviId, hasExistingPhoto, previewUrl]);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCompressing(true);
    try {
      const result = await compressClientPhoto(file, 'item');
      setSizeInfo(`Resized: ${formatFileSize(result.originalBytes)} → ${formatFileSize(result.compressedBytes)} ✓`);
      onSelectCompressed?.(result.file);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setCompressing(false);
    }
  }

  const displayUrl = previewUrl || (hasExistingPhoto ? existingUrl : '');

  return (
    <div className="girvi-item-photo-box girvi-col-span-all">
      <div className="girvi-item-photo-thumb">
        {displayUrl ? (
          <img src={displayUrl} alt="Pledged ornament" className="girvi-avatar-img" />
        ) : (
          <span>No Photo</span>
        )}
      </div>
      <div className="girvi-client-photo-actions">
        <strong>Ornament / Item Photo (दागिन्याचा फोटो)</strong>
        <span className="girvi-cell-sub">
          {sizeInfo || 'Auto-resizes big iPhone & HEIC photos inside your browser (public/items/)'}
        </span>
        <div className="action-row" style={{ flexWrap: 'wrap', marginTop: 6 }}>
          <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
            {compressing ? 'Resizing...' : displayUrl ? 'Change Photo' : 'Upload Photo'}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={handleFileChange}
            />
          </label>
          <label className="btn btn-gold btn-xs" style={{ cursor: 'pointer' }}>
            Take Photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={handleFileChange}
            />
          </label>
          {displayUrl && (
            <button
              type="button"
              className="btn btn-danger btn-xs"
              onClick={() => {
                setSizeInfo('');
                onRemove?.();
              }}
            >
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
