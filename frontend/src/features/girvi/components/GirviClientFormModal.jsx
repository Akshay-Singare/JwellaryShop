import { useEffect, useState } from 'react';
import { api } from '../../../api';
import { compressClientPhoto, formatFileSize } from '../clientPhotoUtils';
import { ID_PROOF_TYPES } from '../girviUtils';
import {
  sanitizeAadhaarInput,
  sanitizePhoneInput,
  validateGirviClientForm,
} from '../girviValidation';
import GirviClientAvatar from './GirviClientAvatar';

export default function GirviClientFormModal({ client, onClose, onSaved, notify }) {
  const isEdit = Boolean(client?.id);
  const [form, setForm] = useState({
    fullName: client?.fullName || '',
    mobileNumber: client?.mobileNumber || '',
    address: client?.address || '',
    idProofType: client?.idProofType || 'Aadhaar Card',
    idProofNumber: client?.idProofNumber || '',
    guarantorName: client?.guarantorName || '',
    guarantorPhone: client?.guarantorPhone || '',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoStats, setPhotoStats] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function updateField(key, value) {
    let next = value;
    if (key === 'mobileNumber' || key === 'guarantorPhone') {
      next = sanitizePhoneInput(value);
    } else if (key === 'idProofNumber' && form.idProofType === 'Aadhaar Card') {
      next = sanitizeAadhaarInput(value);
    }
    setForm((prev) => ({
      ...prev,
      [key]: next,
      ...(key === 'idProofType' && next === 'Aadhaar Card'
        ? { idProofNumber: sanitizeAadhaarInput(prev.idProofNumber) }
        : {}),
    }));
    setFieldErrors((prev) => {
      if (!prev[key] && key !== 'idProofType') return prev;
      const copy = { ...prev };
      delete copy[key];
      if (key === 'idProofType') delete copy.idProofNumber;
      return copy;
    });
  }

  async function handlePhotoSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setCompressing(true);
    try {
      const result = await compressClientPhoto(file, 'client');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPhotoFile(result.file);
      setPhotoStats(`Resized: ${formatFileSize(result.originalBytes)} → ${formatFileSize(result.compressedBytes)} ✓`);
      setPreviewUrl(URL.createObjectURL(result.file));
      setRemoveExistingPhoto(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const errs = validateGirviClientForm(form);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        mobileNumber: form.mobileNumber.trim() || null,
        address: form.address.trim() || null,
        idProofType: form.idProofNumber.trim() ? form.idProofType : null,
        idProofNumber: form.idProofNumber.trim() || null,
        guarantorName: form.guarantorName.trim() || null,
        guarantorPhone: form.guarantorPhone.trim() || null,
      };

      let saved = isEdit
        ? await api.updateGirviClient(client.id, payload)
        : await api.createGirviClient(payload);

      let photoWarning = '';
      if (photoFile) {
        try {
          saved = await api.uploadGirviClientPhoto(saved.id, photoFile);
        } catch (photoErr) {
          photoWarning = photoErr.message || 'Client photo could not be uploaded.';
        }
      } else if (isEdit && removeExistingPhoto && client.hasPhoto) {
        try {
          saved = await api.deleteGirviClientPhoto(saved.id);
        } catch (photoErr) {
          photoWarning = photoErr.message || 'Old photo could not be removed.';
        }
      }

      if (photoWarning) {
        notify?.(
          `Client "${saved.fullName}" saved, but ${photoWarning} You can add it via Edit.`,
          'error'
        );
      } else {
        notify?.(
          isEdit ? 'Girvi client updated.' : `Client "${saved.fullName}" saved!`,
          'success'
        );
      }
      onSaved?.(saved, isEdit);
    } catch (err) {
      setError(err.message);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  const showExistingPhoto = Boolean(isEdit && client?.hasPhoto && !removeExistingPhoto && !previewUrl);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit Girvi Client' : 'Add Girvi Client'}>
      <div className="girvi-modal" style={{ maxWidth: 680 }}>
        <div className="modal-header">
          <div>
            <h2>{isEdit ? `Edit Client — ${client.fullName}` : 'Add Girvi Client (ग्राहक नोंद)'}</h2>
            <p className="muted">Save basic info &amp; photo once — reuse automatically for every future Girvi entry</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="girvi-modal-body">
            {error && <div className="error-banner">{error}</div>}

            <div className="girvi-section">
              <div className="girvi-client-photo-row">
                <GirviClientAvatar
                  clientId={showExistingPhoto ? client.id : null}
                  hasPhoto={showExistingPhoto}
                  previewUrl={previewUrl}
                  name={form.fullName}
                  size={76}
                />
                <div className="girvi-client-photo-actions">
                  <strong>Client Photo (ग्राहकाचा फोटो)</strong>
                  <span className="girvi-cell-sub">
                    {photoStats || 'Auto-resizes big iPhone & HEIC photos inside your browser (public/clients/)'}
                  </span>
                  <div className="action-row" style={{ flexWrap: 'wrap', marginTop: 6 }}>
                    <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                      {compressing ? 'Resizing...' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={handlePhotoSelected}
                      />
                    </label>
                    <label className="btn btn-gold btn-xs" style={{ cursor: 'pointer' }}>
                      Take Photo
                      <input
                        type="file"
                        accept="image/*"
                        capture="user"
                        hidden
                        onChange={handlePhotoSelected}
                      />
                    </label>
                    {(previewUrl || showExistingPhoto) && (
                      <button
                        type="button"
                        className="btn btn-danger btn-xs"
                        onClick={() => {
                          if (previewUrl) URL.revokeObjectURL(previewUrl);
                          setPreviewUrl('');
                          setPhotoFile(null);
                          setPhotoStats('');
                          setRemoveExistingPhoto(true);
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="girvi-section">
              <div className="girvi-grid-2">
                <div className="field">
                  <label htmlFor="gc-name">Client Full Name *</label>
                  <input
                    id="gc-name"
                    className={`input ${fieldErrors.fullName ? 'girvi-input-error' : ''}`}
                    maxLength={120}
                    value={form.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                    placeholder="Full name"
                  />
                  {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gc-mobile">Mobile Number</label>
                  <input
                    id="gc-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    className={`input ${fieldErrors.mobileNumber ? 'girvi-input-error' : ''}`}
                    value={form.mobileNumber}
                    onChange={(e) => updateField('mobileNumber', e.target.value)}
                    placeholder="10-digit WhatsApp no."
                  />
                  {fieldErrors.mobileNumber && <span className="field-error">{fieldErrors.mobileNumber}</span>}
                </div>

                <div className="field girvi-col-span-all">
                  <label htmlFor="gc-addr">Address</label>
                  <input
                    id="gc-addr"
                    className="input"
                    maxLength={500}
                    value={form.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Village / Area / City"
                  />
                </div>

                <div className="field">
                  <label htmlFor="gc-idtype">ID Proof Type</label>
                  <select
                    id="gc-idtype"
                    className="input"
                    value={form.idProofType}
                    onChange={(e) => updateField('idProofType', e.target.value)}
                  >
                    {ID_PROOF_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="gc-idno">
                    {form.idProofType === 'Aadhaar Card'
                      ? 'Aadhaar Number (12 digits)'
                      : form.idProofType === 'PAN Card'
                      ? 'PAN Number'
                      : 'ID Proof Number'}
                  </label>
                  <input
                    id="gc-idno"
                    inputMode={form.idProofType === 'Aadhaar Card' ? 'numeric' : 'text'}
                    maxLength={form.idProofType === 'Aadhaar Card' ? 12 : form.idProofType === 'PAN Card' ? 10 : 60}
                    className={`input ${fieldErrors.idProofNumber ? 'girvi-input-error' : ''}`}
                    value={form.idProofNumber}
                    onChange={(e) => updateField('idProofNumber', e.target.value)}
                    placeholder={form.idProofType === 'Aadhaar Card' ? 'Enter 12-digit Aadhaar number' : 'Enter ID number'}
                  />
                  {fieldErrors.idProofNumber && <span className="field-error">{fieldErrors.idProofNumber}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gc-gname">Guarantor Name (optional)</label>
                  <input
                    id="gc-gname"
                    className="input"
                    value={form.guarantorName}
                    onChange={(e) => updateField('guarantorName', e.target.value)}
                    placeholder="Reference / witness name"
                  />
                </div>

                <div className="field">
                  <label htmlFor="gc-gphone">Guarantor Phone (optional)</label>
                  <input
                    id="gc-gphone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    className={`input ${fieldErrors.guarantorPhone ? 'girvi-input-error' : ''}`}
                    value={form.guarantorPhone}
                    onChange={(e) => updateField('guarantorPhone', e.target.value)}
                    placeholder="10-digit phone"
                  />
                  {fieldErrors.guarantorPhone && <span className="field-error">{fieldErrors.guarantorPhone}</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="girvi-modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-gold" disabled={saving || compressing}>
              {saving ? 'Saving...' : isEdit ? 'Update Client' : 'Save Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
