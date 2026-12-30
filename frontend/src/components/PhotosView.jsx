import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { formatDateTime } from '../utils/format';
import { formatFileSize, optimizeImageForUpload } from '../utils/imageOptimizer';

const PHOTO_CATEGORIES = ['Gold', 'Silver', 'Diamond', 'Other'];
const MAX_FALLBACK = 35;

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PhotosView({ onConnectionChange, notify, refreshKey }) {
  const fileInputRef = useRef(null);

  const [photos, setPhotos] = useState([]);
  const [count, setCount] = useState(0);
  const [maxLimit, setMaxLimit] = useState(MAX_FALLBACK);
  const [remaining, setRemaining] = useState(MAX_FALLBACK);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageVersions, setImageVersions] = useState({});

  const [editingPhoto, setEditingPhoto] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [sizeInfo, setSizeInfo] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Gold');
  const [saving, setSaving] = useState(false);

  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPhotos();
      setPhotos(res?.photos || []);
      setCount(res?.count ?? 0);
      setMaxLimit(res?.maxLimit ?? MAX_FALLBACK);
      setRemaining(res?.remaining ?? MAX_FALLBACK);
      onConnectionChange?.(true);
    } catch (err) {
      setError(err.message);
      if (err.isNetworkError) onConnectionChange?.(false);
    } finally {
      setLoading(false);
    }
  }, [onConnectionChange]);

  useEffect(() => {
    const timer = setTimeout(loadPhotos, 0);
    return () => clearTimeout(timer);
  }, [loadPhotos, refreshKey]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function getPhotoSrc(photo) {
    const base = api.getPhotoFileUrl(photo.id);
    const v = imageVersions[photo.id];
    return v ? `${base}?v=${v}` : base;
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0] || null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSizeInfo('');

    if (!file) {
      setSelectedFile(null);
      setPreviewUrl('');
      return;
    }

    try {
      const result = await optimizeImageForUpload(file, 'gallery');
      setSelectedFile(result.file);
      setPreviewUrl(URL.createObjectURL(result.file));
      setSizeInfo(
        `Auto-resized: ${formatFileSize(result.originalBytes)} → ${formatFileSize(result.compressedBytes)}`
      );
    } catch (err) {
      notify(err.message || 'Could not process image.', 'error');
      e.target.value = '';
      setSelectedFile(null);
      setPreviewUrl('');
    }
  }

  function resetForm() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setEditingPhoto(null);
    setSelectedFile(null);
    setSizeInfo('');
    setPreviewUrl('');
    setTitle('');
    setDescription('');
    setCategory('Gold');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function startEdit(photo) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setEditingPhoto(photo);
    setSelectedFile(null);
    setSizeInfo('');
    setPreviewUrl('');
    setTitle(photo.title || '');
    setDescription(photo.description || '');
    setCategory(photo.category || 'Gold');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setLightboxPhoto(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const isEditing = Boolean(editingPhoto);
  const limitReached = count >= maxLimit;
  const formDisabled = saving || (!isEditing && limitReached);
  const usedPct = Math.min((count / Math.max(maxLimit, 1)) * 100, 100);

  async function handleSubmit(e) {
    e.preventDefault();

    if (isEditing) {
      setSaving(true);
      try {
        const updated = await api.updatePhoto(editingPhoto.id, {
          file: selectedFile,
          title: title.trim(),
          description: description.trim(),
          category,
        });
        if (selectedFile) {
          setImageVersions((prev) => ({ ...prev, [updated.id]: Date.now() }));
        }
        notify('Jewellery photo updated successfully.', 'success');
        resetForm();
        await loadPhotos();
      } catch (err) {
        notify(err.message, 'error');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (limitReached) {
      notify(`Maximum limit of ${maxLimit} photos reached. Delete a photo first.`, 'error');
      return;
    }
    if (!selectedFile) {
      notify('Please choose a jewellery photo first.', 'error');
      return;
    }

    setSaving(true);
    try {
      await api.uploadPhoto(selectedFile, { title, description, category });
      notify('Jewellery photo uploaded successfully.', 'success');
      resetForm();
      await loadPhotos();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(photo) {
    const label = photo.title || photo.fileName;
    if (!window.confirm(`Delete photo "${label}"?`)) return;
    try {
      await api.deletePhoto(photo.id);
      notify('Photo deleted.', 'success');
      if (lightboxPhoto?.id === photo.id) setLightboxPhoto(null);
      if (editingPhoto?.id === photo.id) resetForm();
      await loadPhotos();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  const activePreviewSrc = previewUrl || (editingPhoto ? getPhotoSrc(editingPhoto) : '');

  return (
    <div className="view-stack">
      <section className="panel form-panel">
        <div className="panel-header">
          <div>
            <h2>{isEditing ? 'Edit Jewellery Photo' : 'Upload Jewellery Photo'}</h2>
            <p className="muted">
              {isEditing
                ? 'Update only the fields you want to change — leaving the image empty keeps the current photo.'
                : `Only Admin can add or remove photos. Maximum ${maxLimit} photos can be stored.`}
            </p>
          </div>
          <div className="action-row">
            {isEditing && (
              <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
                Cancel Edit
              </button>
            )}
            <div className={`photo-quota ${limitReached ? 'quota-full' : ''}`}>
              <strong>
                {count} / {maxLimit}
              </strong>
              <span>{limitReached ? 'Limit reached' : `${remaining} left`}</span>
            </div>
          </div>
        </div>

        <div className="quota-track">
          <div
            className={`quota-fill ${limitReached ? 'quota-fill-full' : ''}`}
            style={{ width: `${usedPct}%` }}
          />
        </div>

        {!isEditing && limitReached && (
          <div className="error-banner" style={{ marginTop: 14 }}>
            Maximum limit of <strong>{maxLimit} photos</strong> reached. Delete an existing photo to
            upload a new one.
          </div>
        )}

        <form className="photo-upload-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="photo-file">
                {isEditing ? 'Replace Image (Optional)' : 'Jewellery Image *'}
              </label>
              <input
                ref={fileInputRef}
                id="photo-file"
                type="file"
                accept="image/*"
                className="input"
                disabled={formDisabled}
                onChange={handleFileSelect}
              />
              {sizeInfo && <span className="calc-hint">{sizeInfo} ✓</span>}
            </div>

            <div className="field">
              <label htmlFor="photo-title">Title / Item Name</label>
              <input
                id="photo-title"
                className="input"
                placeholder="e.g. 22K Gold Necklace"
                disabled={formDisabled}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="photo-cat">Category</label>
              <select
                id="photo-cat"
                className="input"
                disabled={formDisabled}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {PHOTO_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field-full">
              <label htmlFor="photo-desc">Description</label>
              <textarea
                id="photo-desc"
                rows="2"
                maxLength={1000}
                className="input"
                placeholder="Add details like weight, purity, design notes..."
                disabled={formDisabled}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {activePreviewSrc && (
            <div className="upload-preview-row">
              <img src={activePreviewSrc} alt="Preview" className="upload-preview-img" />
              <div className="upload-preview-meta">
                <strong>
                  {selectedFile
                    ? selectedFile.name
                    : editingPhoto?.title || editingPhoto?.fileName || 'Current photo'}
                </strong>
                <span className="muted">
                  {selectedFile
                    ? `${formatBytes(selectedFile.size)} (new image)`
                    : `${formatBytes(editingPhoto?.fileSize)} (current photo kept unless replaced)`}
                </span>
                {selectedFile && (
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => {
                      if (previewUrl) URL.revokeObjectURL(previewUrl);
                      setSelectedFile(null);
                      setPreviewUrl('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    {isEditing ? 'Keep Current Photo' : 'Remove Selection'}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-gold"
              disabled={formDisabled || (!isEditing && !selectedFile)}
            >
              {saving ? 'Saving...' : isEditing ? 'Update Photo' : 'Upload Photo'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Saved Jewellery Photos</h2>
            <p className="muted">Click any photo to view full size</p>
          </div>
        </div>

        {error && (
          <div className="error-banner">
            <strong>Could not load photos:</strong> {error}
          </div>
        )}

        {loading ? (
          <div className="state-card">Loading photos...</div>
        ) : photos.length ? (
          <div className="photo-grid">
            {photos.map((photo) => (
              <article
                className={`photo-card ${editingPhoto?.id === photo.id ? 'photo-card-editing' : ''}`}
                key={photo.id}
              >
                <button
                  type="button"
                  className="photo-thumb-btn"
                  onClick={() => setLightboxPhoto(photo)}
                  aria-label={`View ${photo.title || photo.fileName}`}
                >
                  <img
                    src={getPhotoSrc(photo)}
                    alt={photo.title || 'Jewellery photo'}
                    loading="lazy"
                  />
                </button>
                <div className="photo-card-body">
                  <div className="photo-card-top">
                    <strong className="photo-title">{photo.title || 'Untitled Jewellery'}</strong>
                    {photo.category && <span className="mj-cat-pill">{photo.category}</span>}
                  </div>
                  {photo.description && (
                    <p className="photo-description">{photo.description}</p>
                  )}
                  <div className="photo-meta">
                    <span>{formatBytes(photo.fileSize)}</span>
                    <span>{formatDateTime(photo.createdAt)}</span>
                  </div>
                  <div className="action-row photo-card-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => startEdit(photo)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-xs"
                      onClick={() => handleDelete(photo)}
                    >
                      Delete Photo
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted empty-text">No jewellery photos uploaded yet.</p>
        )}
      </section>

      {lightboxPhoto && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>{lightboxPhoto.title || 'Jewellery Photo'}</h2>
                <p className="muted">
                  {lightboxPhoto.category ? `${lightboxPhoto.category} · ` : ''}
                  {formatBytes(lightboxPhoto.fileSize)} · {formatDateTime(lightboxPhoto.createdAt)}
                </p>
              </div>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => startEdit(lightboxPhoto)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDelete(lightboxPhoto)}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setLightboxPhoto(null)}
                >
                  Close
                </button>
              </div>
            </div>
            <div className="lightbox-img-wrap">
              <img
                src={getPhotoSrc(lightboxPhoto)}
                alt={lightboxPhoto.title || 'Jewellery photo'}
              />
            </div>
            {lightboxPhoto.description && (
              <div className="lightbox-desc">{lightboxPhoto.description}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
