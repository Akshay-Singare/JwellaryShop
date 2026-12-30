import { useEffect, useState } from 'react';
import { api } from '../../../api';
import { clientInitials } from '../clientPhotoUtils';

/**
 * Fetches a client's private ADMIN-only photo with JWT Authorization header
 * and falls back cleanly to initials when unavailable.
 */
export default function GirviClientAvatar({
  clientId,
  hasPhoto,
  name,
  previewUrl = '',
  className = '',
  size = 44,
  refreshToken = 0,
}) {
  const [blobUrl, setBlobUrl] = useState('');

  useEffect(() => {
    if (previewUrl || !clientId || !hasPhoto) {
      return undefined;
    }

    let cancelled = false;
    let localUrl = '';

    api
      .fetchGirviClientPhotoBlob(clientId)
      .then((blob) => {
        if (cancelled || !blob) return;
        localUrl = URL.createObjectURL(blob);
        setBlobUrl(localUrl);
      })
      .catch(() => {
        if (!cancelled) setBlobUrl('');
      });

    return () => {
      cancelled = true;
      if (localUrl) URL.revokeObjectURL(localUrl);
      setBlobUrl('');
    };
  }, [clientId, hasPhoto, previewUrl, refreshToken]);

  const src = previewUrl || (clientId && hasPhoto ? blobUrl : '');
  const style = { width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.36)) };

  return (
    <span
      className={`girvi-avatar ${className}`.trim()}
      style={style}
      aria-label={name || 'Client photo'}
    >
      {src ? (
        <img src={src} alt={name || 'Client'} className="girvi-avatar-img" />
      ) : (
        <span>{clientInitials(name)}</span>
      )}
    </span>
  );
}
