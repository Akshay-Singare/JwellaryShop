import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { formatCurrency, formatDateTime } from '../utils/format';
import { fromPaise, toPaise } from '../utils/pricing';

function calcKaratFrom24k(gold24kValue, targetKarat) {
  const paise24 = toPaise(gold24kValue);
  if (paise24 === null || paise24 <= 0n) return null;
  const scaled = (paise24 * BigInt(targetKarat) + 12n) / 24n; // exact HALF_UP
  return fromPaise(scaled);
}

export default function RatesView({ onConnectionChange, notify, refreshKey }) {
  const [form, setForm] = useState({
    gold24kPerGram: '',
    gold22kPerGram: '',
    gold18kPerGram: '',
    silverPerGram: '',
  });
  const [updatedAt, setUpdatedAt] = useState(null);
  const [hasSavedRates, setHasSavedRates] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const loadRates = useCallback(async () => {
    setLoading(true);
    setSaveError('');
    try {
      const res = await api.getMetalRates();
      setHasSavedRates(Boolean(res?.available));
      setUpdatedAt(res?.updatedAt || null);
      setForm({
        gold24kPerGram: res?.gold24kPerGram ?? '',
        gold22kPerGram: res?.gold22kPerGram ?? '',
        gold18kPerGram: res?.gold18kPerGram ?? '',
        silverPerGram: res?.silverPerGram ?? '',
      });
      onConnectionChange?.(true);
    } catch (err) {
      if (err.isNetworkError) onConnectionChange?.(false);
      setSaveError(err.message);
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [onConnectionChange, notify]);

  useEffect(() => {
    const timer = setTimeout(loadRates, 0);
    return () => clearTimeout(timer);
  }, [loadRates, refreshKey]);

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  }

  function handleAutoFillGold() {
    const k22 = calcKaratFrom24k(form.gold24kPerGram, 22);
    const k18 = calcKaratFrom24k(form.gold24kPerGram, 18);
    if (k22 === null || k18 === null) {
      notify('Enter Gold 24K (₹/g) first to auto-calculate 22K & 18K.', 'error');
      return;
    }
    setForm((prev) => ({
      ...prev,
      gold22kPerGram: k22,
      gold18kPerGram: k18,
    }));
    notify('Calculated 22K and 18K rates from 24K.', 'success');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    const fields = [
      ['gold24kPerGram', 'Gold 24K'],
      ['gold22kPerGram', 'Gold 22K'],
      ['gold18kPerGram', 'Gold 18K'],
      ['silverPerGram', 'Silver'],
    ];

    let anyProvided = false;
    fields.forEach(([key, label]) => {
      const raw = String(form[key] ?? '').trim();
      if (raw !== '') {
        anyProvided = true;
        const num = Number(raw);
        if (Number.isNaN(num) || num <= 0) {
          errors[key] = `${label} rate must be greater than 0.`;
        }
      }
    });

    if (!anyProvided) {
      notify('Please enter at least one rate before saving.', 'error');
      return;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setSaveError('');
    setFieldErrors({});
    try {
      const payload = {
        gold24kPerGram: form.gold24kPerGram === '' ? null : Number(form.gold24kPerGram),
        gold22kPerGram: form.gold22kPerGram === '' ? null : Number(form.gold22kPerGram),
        gold18kPerGram: form.gold18kPerGram === '' ? null : Number(form.gold18kPerGram),
        silverPerGram: form.silverPerGram === '' ? null : Number(form.silverPerGram),
      };
      const saved = await api.updateMetalRates(payload);
      setHasSavedRates(Boolean(saved?.available));
      setUpdatedAt(saved?.updatedAt || null);
      setForm({
        gold24kPerGram: saved?.gold24kPerGram ?? '',
        gold22kPerGram: saved?.gold22kPerGram ?? '',
        gold18kPerGram: saved?.gold18kPerGram ?? '',
        silverPerGram: saved?.silverPerGram ?? '',
      });
      onConnectionChange?.(true);
      notify('Showroom rates saved! Home page, calculator & Pavtis are updated.', 'success');
    } catch (err) {
      if (err.isNetworkError) onConnectionChange?.(false);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      setSaveError(err.message);
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const per10g = (val) => {
    const p = toPaise(val);
    return p !== null && p > 0n ? formatCurrency(fromPaise(p * 10n)) : null;
  };
  const perKg = (val) => {
    const p = toPaise(val);
    return p !== null && p > 0n ? formatCurrency(fromPaise(p * 1000n)) : null;
  };

  return (
    <div className="view-stack">
      <section className="panel form-panel">
        <div className="panel-header">
          <div>
            <h2>Today&apos;s Gold &amp; Silver Rates</h2>
            <p className="muted">
              Enter your exact showroom rates once — shown automatically on the public Home page,
              Add Customer auto-calculator, and customer Pavti PDFs.
              {updatedAt ? ` · Last updated ${formatDateTime(updatedAt)}` : ''}
            </p>
          </div>
          {!loading && form.gold24kPerGram !== '' && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleAutoFillGold}
            >
              Auto-calc 22K &amp; 18K
            </button>
          )}
        </div>

        {saveError && (
          <div className="error-banner" style={{ marginBottom: 14 }}>
            <strong>Could not save rates:</strong> {saveError}
          </div>
        )}

        {loading ? (
          <div className="state-card">Loading saved rates...</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-grid rates-input-grid">
              <div className="field">
                <label htmlFor="admin-rate-24k">Gold 24K (₹ / gram)</label>
                <input
                  id="admin-rate-24k"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  className="input"
                  placeholder="e.g. 12900"
                  value={form.gold24kPerGram}
                  onChange={(e) => handleFieldChange('gold24kPerGram', e.target.value)}
                />
                {per10g(form.gold24kPerGram) && (
                  <span className="calc-hint">Per 10g: {per10g(form.gold24kPerGram)}</span>
                )}
                {fieldErrors.gold24kPerGram && (
                  <span className="field-error">{fieldErrors.gold24kPerGram}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="admin-rate-22k">Gold 22K (₹ / gram)</label>
                <input
                  id="admin-rate-22k"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  className="input"
                  placeholder="e.g. 11816"
                  value={form.gold22kPerGram}
                  onChange={(e) => handleFieldChange('gold22kPerGram', e.target.value)}
                />
                {per10g(form.gold22kPerGram) && (
                  <span className="calc-hint">Per 10g: {per10g(form.gold22kPerGram)}</span>
                )}
                {fieldErrors.gold22kPerGram && (
                  <span className="field-error">{fieldErrors.gold22kPerGram}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="admin-rate-18k">Gold 18K (₹ / gram)</label>
                <input
                  id="admin-rate-18k"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  className="input"
                  placeholder="e.g. 9675"
                  value={form.gold18kPerGram}
                  onChange={(e) => handleFieldChange('gold18kPerGram', e.target.value)}
                />
                {per10g(form.gold18kPerGram) && (
                  <span className="calc-hint">Per 10g: {per10g(form.gold18kPerGram)}</span>
                )}
                {fieldErrors.gold18kPerGram && (
                  <span className="field-error">{fieldErrors.gold18kPerGram}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="admin-rate-silver">Silver (₹ / gram)</label>
                <input
                  id="admin-rate-silver"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  className="input"
                  placeholder="e.g. 153"
                  value={form.silverPerGram}
                  onChange={(e) => handleFieldChange('silverPerGram', e.target.value)}
                />
                {perKg(form.silverPerGram) && (
                  <span className="calc-hint">Per 1 kg: {perKg(form.silverPerGram)}</span>
                )}
                {fieldErrors.silverPerGram && (
                  <span className="field-error">{fieldErrors.silverPerGram}</span>
                )}
              </div>
            </div>

            <div className="form-actions" style={{ marginTop: 16 }}>
              <button type="submit" className="btn btn-gold" disabled={saving}>
                {saving ? 'Saving...' : 'Save Rates'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Website Preview</h2>
            <p className="muted">
              {hasSavedRates
                ? 'Live preview of the rates currently shown to customers'
                : 'No rates saved yet — fill the form above and click Save Rates'}
            </p>
          </div>
        </div>
        <div className="form-rates-row">
          <div className="form-rate-chip mj-rate-gold">
            <span>Gold 24K</span>
            <strong>
              {form.gold24kPerGram !== '' ? `${formatCurrency(form.gold24kPerGram)}/g` : '—'}
            </strong>
          </div>
          <div className="form-rate-chip mj-rate-gold">
            <span>Gold 22K</span>
            <strong>
              {form.gold22kPerGram !== '' ? `${formatCurrency(form.gold22kPerGram)}/g` : '—'}
            </strong>
          </div>
          <div className="form-rate-chip mj-rate-gold">
            <span>Gold 18K</span>
            <strong>
              {form.gold18kPerGram !== '' ? `${formatCurrency(form.gold18kPerGram)}/g` : '—'}
            </strong>
          </div>
          <div className="form-rate-chip mj-rate-silver">
            <span>Silver</span>
            <strong>
              {form.silverPerGram !== '' ? `${formatCurrency(form.silverPerGram)}/g` : '—'}
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
