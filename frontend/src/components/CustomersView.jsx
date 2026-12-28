import { useEffect, useState } from 'react';
import { api } from '../api';
import { emptyToNull, formatCurrency, formatDateTime } from '../utils/format';
import {
  calcSavingsExact,
  calcTotalPriceExact,
  getRateLabel,
  getRatePerGram,
} from '../utils/pricing';
import ReportModal from './ReportModal';
import WhatsAppIcon from './WhatsAppIcon';

const ITEM_CATEGORIES = ['Gold', 'Silver', 'Platinum', 'Diamond', 'Other'];
const GOLD_PURITIES = [
  { id: '24K', label: '24K Gold' },
  { id: '22K', label: '22K Gold' },
  { id: '18K', label: '18K Gold' },
  { id: 'OTHER', label: 'Other' },
];
const DEFAULT_REPORT_NOTE = '';

const EMPTY_FORM = {
  fullName: '',
  mobileNumber: '',
  notes: '',
  reportItemName: '',
  reportCategory: 'Gold',
  reportWeightGrams: '',
  reportTotalPrice: '',
  reportFinalAmount: '',
  reportNote: DEFAULT_REPORT_NOTE,
};

function customerToForm(customer) {
  if (!customer) return EMPTY_FORM;
  return {
    fullName: customer.fullName || '',
    mobileNumber: customer.mobileNumber || '',
    notes: customer.notes || '',
    reportItemName: customer.reportItemName || '',
    reportCategory: customer.reportCategory || 'Gold',
    reportWeightGrams: customer.reportWeightGrams ?? '',
    reportTotalPrice: customer.reportTotalPrice ?? '',
    reportFinalAmount: customer.reportFinalAmount ?? '',
    reportNote: customer.reportNote || DEFAULT_REPORT_NOTE,
  };
}

export default function CustomersView({
  editingCustomer,
  onClearEditing,
  addedCustomers,
  onCustomerSaved,
  onCustomerDeleted,
  onDataChanged,
  onConnectionChange,
  notify,
}) {
  const [prevEditingId, setPrevEditingId] = useState(editingCustomer?.id ?? null);
  const [editingId, setEditingId] = useState(editingCustomer?.id ?? null);
  const [form, setForm] = useState(() => customerToForm(editingCustomer));
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [lastSavedCustomer, setLastSavedCustomer] = useState(null);
  const [reportCustomer, setReportCustomer] = useState(null);

  const [ratesLoading, setRatesLoading] = useState(true);
  const [ratesMeta, setRatesMeta] = useState(null);
  const [goldPurity, setGoldPurity] = useState('22K');
  const [customKarat, setCustomKarat] = useState('');
  const [rates, setRates] = useState({
    gold24k: '',
    gold22k: '',
    gold18k: '',
    silverPerGram: '',
    platinumPerGram: '',
  });

  function applyLiveRates(res) {
    setRatesMeta(res);
    if (res?.available) {
      const nextRates = {
        gold24k: res.gold24kPerGram ?? '',
        gold22k: res.gold22kPerGram ?? '',
        gold18k: res.gold18kPerGram ?? '',
        silverPerGram: res.silverPerGram ?? '',
        platinumPerGram: res.platinumPerGram ?? '',
      };
      setRates(nextRates);
      return nextRates;
    }
    return null;
  }

  useEffect(() => {
    let active = true;
    api
      .getMetalRates(false)
      .then((res) => {
        if (!active) return;
        applyLiveRates(res);
      })
      .catch(() => {
        if (!active) return;
        setRatesMeta({
          available: false,
          note: 'Unable to fetch live rates right now. You can enter Total Price manually.',
        });
      })
      .finally(() => {
        if (active) setRatesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshRates() {
    setRatesLoading(true);
    try {
      const res = await api.getMetalRates(true);
      const nextRates = applyLiveRates(res);
      if (nextRates && form.reportWeightGrams) {
        const rate = getRatePerGram(form.reportCategory, goldPurity, nextRates, customKarat);
        const calc = calcTotalPriceExact(form.reportWeightGrams, rate);
        if (calc !== null) {
          setForm((prev) => ({ ...prev, reportTotalPrice: calc }));
        }
      }
      notify('Live metal rates refreshed.', 'success');
    } catch {
      notify('Could not refresh live rates.', 'error');
    } finally {
      setRatesLoading(false);
    }
  }

  const incomingId = editingCustomer?.id ?? null;
  if (incomingId !== prevEditingId) {
    setPrevEditingId(incomingId);
    setEditingId(incomingId);
    setFieldErrors({});
    setForm(customerToForm(editingCustomer));
  }

  function startEdit(customer) {
    setEditingId(customer.id);
    setForm(customerToForm(customer));
    setFieldErrors({});
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    onClearEditing?.();
  }

  function handleWeightChange(value) {
    const rate = getRatePerGram(form.reportCategory, goldPurity, rates, customKarat);
    const calc = calcTotalPriceExact(value, rate);
    setForm((prev) => ({
      ...prev,
      reportWeightGrams: value,
      reportTotalPrice: calc !== null ? calc : prev.reportTotalPrice,
    }));
  }

  function handleCategoryChange(nextCategory) {
    const rate = getRatePerGram(nextCategory, goldPurity, rates, customKarat);
    const calc = calcTotalPriceExact(form.reportWeightGrams, rate);
    setForm((prev) => ({
      ...prev,
      reportCategory: nextCategory,
      reportTotalPrice: calc !== null ? calc : prev.reportTotalPrice,
    }));
  }

  function handlePurityChange(nextPurity) {
    setGoldPurity(nextPurity);
    if (form.reportCategory === 'Gold') {
      const rate = getRatePerGram('Gold', nextPurity, rates, customKarat);
      const calc = calcTotalPriceExact(form.reportWeightGrams, rate);
      if (calc !== null) {
        setForm((prev) => ({ ...prev, reportTotalPrice: calc }));
      }
    }
  }

  function handleCustomKaratChange(value) {
    setCustomKarat(value);
    if (form.reportCategory === 'Gold' && goldPurity === 'OTHER') {
      const rate = getRatePerGram('Gold', 'OTHER', rates, value);
      const calc = calcTotalPriceExact(form.reportWeightGrams, rate);
      if (calc !== null) {
        setForm((prev) => ({ ...prev, reportTotalPrice: calc }));
      }
    }
  }

  function handleCalculateFromRate() {
    const rate = getRatePerGram(form.reportCategory, goldPurity, rates, customKarat);
    const calc = calcTotalPriceExact(form.reportWeightGrams, rate);
    if (calc !== null) {
      setForm((prev) => ({ ...prev, reportTotalPrice: calc }));
    }
  }

  const activeRate = getRatePerGram(form.reportCategory, goldPurity, rates, customKarat);
  const activeRateLabel = getRateLabel(form.reportCategory, goldPurity, customKarat);
  const customKaratInvalid =
    form.reportCategory === 'Gold' &&
    goldPurity === 'OTHER' &&
    customKarat !== '' &&
    (Number(customKarat) <= 0 || Number(customKarat) > 24 || Number.isNaN(Number(customKarat)));
  const exactCalcTotal = calcTotalPriceExact(form.reportWeightGrams, activeRate);

  const savingsInfo = calcSavingsExact(form.reportTotalPrice, form.reportFinalAmount);
  const hasFinalPriceError = savingsInfo.isInvalid;
  const previewSavings = savingsInfo.savedAmount;
  const previewPct = savingsInfo.savingsPct;

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    const trimmedName = form.fullName.trim();
    const trimmedPhone = form.mobileNumber.trim();

    if (!trimmedName) {
      errors.fullName = 'Full name is required.';
    }
    if (trimmedPhone && !/^[0-9]{10}$/.test(trimmedPhone)) {
      errors.mobileNumber = 'Phone number must be exactly 10 digits.';
    }
    if (hasFinalPriceError) {
      errors.reportFinalAmount = 'Final price cannot be greater than total price.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setFieldErrors({});

    const payload = {
      fullName: trimmedName,
      mobileNumber: emptyToNull(trimmedPhone),
      notes: emptyToNull(form.notes),
      reportItemName: emptyToNull(form.reportItemName),
      reportCategory: emptyToNull(form.reportItemName)
        ? form.reportCategory
        : emptyToNull(form.reportCategory),
      reportWeightGrams:
        form.reportWeightGrams === '' || form.reportWeightGrams === null
          ? null
          : Number(form.reportWeightGrams),
      reportTotalPrice:
        form.reportTotalPrice === '' || form.reportTotalPrice === null
          ? null
          : Number(form.reportTotalPrice),
      reportFinalAmount:
        form.reportFinalAmount === '' || form.reportFinalAmount === null
          ? null
          : Number(form.reportFinalAmount),
      reportNote: emptyToNull(form.reportNote),
    };

    try {
      const wasEdit = Boolean(editingId);
      let saved;
      if (wasEdit) {
        saved = await api.updateCustomer(editingId, payload);
        notify('Customer updated successfully.', 'success');
      } else {
        saved = await api.createCustomer(payload);
        notify(`Customer saved on ${formatDateTime(saved?.createdAt)}.`, 'success');
      }
      onConnectionChange?.(true);
      setLastSavedCustomer(saved);
      onCustomerSaved?.(saved, wasEdit);
      resetForm();
    } catch (err) {
      if (err.isNetworkError) onConnectionChange?.(false);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(customer) {
    if (!window.confirm(`Delete customer "${customer.fullName}"?`)) return;
    try {
      await api.deleteCustomer(customer.id);
      notify('Customer deleted.', 'success');
      if (lastSavedCustomer?.id === customer.id) setLastSavedCustomer(null);
      if (editingId === customer.id) resetForm();
      onCustomerDeleted?.(customer.id);
      onDataChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="view-stack">
      <section className="panel form-panel">
        <div className="panel-header">
          <div>
            <h2>{editingId ? 'Edit Customer' : 'Add Customer'}</h2>
            <p className="muted">
              Only Full Name is required. Pavti details are saved and auto-filled when sending PDF on WhatsApp.
            </p>
          </div>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="cust-name">Full Name *</label>
              <input
                id="cust-name"
                className="input"
                placeholder="Enter full name"
                value={form.fullName}
                onChange={(e) => {
                  setForm({ ...form, fullName: e.target.value });
                  if (fieldErrors.fullName) setFieldErrors({ ...fieldErrors, fullName: '' });
                }}
                required
              />
              {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
            </div>

            <div className="field">
              <label htmlFor="cust-mobile">Phone No. (10 digits)</label>
              <input
                id="cust-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                className="input"
                placeholder="Optional 10-digit phone number"
                value={form.mobileNumber}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setForm({ ...form, mobileNumber: digitsOnly });
                  if (fieldErrors.mobileNumber) {
                    setFieldErrors({ ...fieldErrors, mobileNumber: '' });
                  }
                }}
              />
              {fieldErrors.mobileNumber && (
                <span className="field-error">{fieldErrors.mobileNumber}</span>
              )}
            </div>

            <div className="field field-full">
              <label htmlFor="cust-notes">Extra Info</label>
              <textarea
                id="cust-notes"
                rows="2"
                className="input"
                placeholder="Optional extra information..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              {fieldErrors.notes && <span className="field-error">{fieldErrors.notes}</span>}
            </div>
          </div>

          <div className="form-section-divider">
            <span>Pavti Details (Saved in Database)</span>
          </div>

          {/* Live Gold / Silver / Platinum Rates Bar */}
          <div className="live-rates-card">
            <div className="section-head-inline">
              <div>
                <strong className="live-rates-heading">Today&apos;s Live Rates — Maharashtra</strong>
                {ratesMeta?.updatedAt && (
                  <span className="live-rates-updated">
                    {' '}· Updated {formatDateTime(ratesMeta.updatedAt)}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={refreshRates}
                disabled={ratesLoading}
              >
                {ratesLoading ? 'Fetching...' : 'Refresh Rates'}
              </button>
            </div>

            <div className="form-rates-row">
              <div className="form-rate-chip mj-rate-gold">
                <span>Gold 24K</span>
                <strong>{rates.gold24k !== '' ? `${formatCurrency(rates.gold24k)}/g` : '—'}</strong>
              </div>
              <div className="form-rate-chip mj-rate-gold">
                <span>Gold 22K</span>
                <strong>{rates.gold22k !== '' ? `${formatCurrency(rates.gold22k)}/g` : '—'}</strong>
              </div>
              <div className="form-rate-chip mj-rate-gold">
                <span>Gold 18K</span>
                <strong>{rates.gold18k !== '' ? `${formatCurrency(rates.gold18k)}/g` : '—'}</strong>
              </div>
              <div className="form-rate-chip mj-rate-silver">
                <span>Silver</span>
                <strong>
                  {rates.silverPerGram !== '' ? `${formatCurrency(rates.silverPerGram)}/g` : '—'}
                </strong>
              </div>
              <div className="form-rate-chip mj-rate-platinum">
                <span>Platinum</span>
                <strong>
                  {rates.platinumPerGram !== '' ? `${formatCurrency(rates.platinumPerGram)}/g` : '—'}
                </strong>
              </div>
            </div>

            {form.reportCategory === 'Gold' && (
              <div className="purity-row">
                <span className="muted">Gold Purity for Auto-Price:</span>
                {GOLD_PURITIES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`purity-pill ${goldPurity === p.id ? 'active' : ''}`}
                    onClick={() => handlePurityChange(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
                {goldPurity === 'OTHER' && (
                  <div className="custom-purity-wrap">
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="24"
                      className="input custom-purity-input"
                      placeholder="e.g. 15"
                      aria-label="Custom gold purity in karats"
                      value={customKarat}
                      onChange={(e) => handleCustomKaratChange(e.target.value)}
                    />
                    <span className="muted">K</span>
                    {activeRate !== '' && !customKaratInvalid && (
                      <span className="calc-hint">({formatCurrency(activeRate)}/g)</span>
                    )}
                    {customKaratInvalid && (
                      <span className="field-error">Enter 0.1–24 K</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {ratesMeta && !ratesMeta.available && (
              <p className="rate-note" style={{ marginTop: 8, marginBottom: 0 }}>
                {ratesMeta.note}
              </p>
            )}
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="cust-item">Name of Thing (Item Name)</label>
              <input
                id="cust-item"
                className="input"
                placeholder="e.g. Gold Necklace"
                value={form.reportItemName}
                onChange={(e) => setForm({ ...form, reportItemName: e.target.value })}
              />
              {fieldErrors.reportItemName && (
                <span className="field-error">{fieldErrors.reportItemName}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="cust-cat">Category</label>
              <select
                id="cust-cat"
                className="input"
                value={form.reportCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="cust-weight">Weight (grams)</label>
              <input
                id="cust-weight"
                type="number"
                step="0.001"
                min="0"
                className="input"
                placeholder="Enter weight to auto-calc total"
                value={form.reportWeightGrams}
                onChange={(e) => handleWeightChange(e.target.value)}
              />
              {fieldErrors.reportWeightGrams && (
                <span className="field-error">{fieldErrors.reportWeightGrams}</span>
              )}
            </div>

            <div className="field">
              <div className="label-with-action">
                <label htmlFor="cust-total">Total Price / MRP (₹)</label>
                {activeRate > 0 && Number(form.reportWeightGrams) > 0 && (
                  <button
                    type="button"
                    className="link-btn tiny-link"
                    onClick={handleCalculateFromRate}
                  >
                    Auto-calc
                  </button>
                )}
              </div>
              <input
                id="cust-total"
                type="number"
                step="0.01"
                min="0"
                className="input"
                placeholder="Auto-calculated from weight"
                value={form.reportTotalPrice}
                onChange={(e) => setForm({ ...form, reportTotalPrice: e.target.value })}
              />
              {exactCalcTotal !== null ? (
                <span className="calc-hint">
                  {activeRateLabel}: {formatCurrency(activeRate)}/g × {form.reportWeightGrams} g ={' '}
                  {formatCurrency(exactCalcTotal)}
                </span>
              ) : (
                Number(form.reportWeightGrams) > 0 && (
                  <span className="calc-hint">
                    No rate available — enter total &amp; final price manually.
                  </span>
                )
              )}
              {fieldErrors.reportTotalPrice && (
                <span className="field-error">{fieldErrors.reportTotalPrice}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="cust-final">Discounted / Final Price (₹)</label>
              <input
                id="cust-final"
                type="number"
                step="0.01"
                min="0"
                className="input"
                placeholder="Enter final payable price"
                value={form.reportFinalAmount}
                onChange={(e) => {
                  setForm({ ...form, reportFinalAmount: e.target.value });
                  if (fieldErrors.reportFinalAmount) {
                    setFieldErrors({ ...fieldErrors, reportFinalAmount: '' });
                  }
                }}
              />
              {(hasFinalPriceError || fieldErrors.reportFinalAmount) && (
                <span className="field-error">
                  {hasFinalPriceError
                    ? 'Final price cannot be greater than total price.'
                    : fieldErrors.reportFinalAmount}
                </span>
              )}
            </div>

            <div className="field field-full">
              <label htmlFor="cust-report-note">Pavti Message / Note</label>
              <input
                id="cust-report-note"
                className="input"
                value={form.reportNote}
                onChange={(e) => setForm({ ...form, reportNote: e.target.value })}
              />
              {fieldErrors.reportNote && (
                <span className="field-error">{fieldErrors.reportNote}</span>
              )}
            </div>
          </div>

          {previewSavings > 0 && (
            <div className="inline-save-preview">
              Customer Saves: <strong>{formatCurrency(previewSavings)}</strong> ({previewPct}% OFF)
            </div>
          )}

          <div className="form-actions" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-gold" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Customer' : 'Submit'}
            </button>
          </div>
        </form>

        {lastSavedCustomer && (
          <div className="saved-report-banner">
            <div>
              <strong>Saved: {lastSavedCustomer.fullName}</strong>
              <span className="saved-report-sub">
                {lastSavedCustomer.createdAt
                  ? ` · ${formatDateTime(lastSavedCustomer.createdAt)}`
                  : ''}
                {' '}— Pavti details saved and ready to send!
              </span>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="btn btn-whatsapp btn-sm btn-with-icon"
                onClick={() => setReportCustomer(lastSavedCustomer)}
              >
                <WhatsAppIcon size={15} />
                <span>Send Pavti</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setLastSavedCustomer(null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </section>

      {addedCustomers.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Added Customers</h2>
              <p className="muted">Customers you just added here</p>
            </div>
          </div>
          <div className="table-wrap table-responsive-cards">
            <table>
              <thead>
                <tr>
                  <th>Full Name</th>
                  <th>Phone No.</th>
                  <th>Item</th>
                  <th>Final Amount</th>
                  <th>Saved Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {addedCustomers.map((c) => (
                  <tr key={c.id}>
                    <td className="card-cell-name" data-label="Full Name">
                      <strong>{c.fullName}</strong>
                    </td>
                    <td data-label="Phone">
                      {c.mobileNumber ? (
                        <a className="phone-tap-link" href={`tel:${c.mobileNumber}`}>
                          {c.mobileNumber}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td data-label="Item">{c.reportItemName || '—'}</td>
                    <td data-label="Final Amount">
                      {c.reportFinalAmount != null ? formatCurrency(c.reportFinalAmount) : '—'}
                    </td>
                    <td data-label="Saved">{formatDateTime(c.createdAt)}</td>
                    <td className="card-cell-actions" data-label="Actions">
                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-whatsapp btn-xs btn-with-icon"
                          onClick={() => setReportCustomer(c)}
                        >
                          <WhatsAppIcon size={13} />
                          <span>Send Pavti</span>
                        </button>
                        {c.reportPdfPath && (
                          <a
                            href={api.getCustomerReportUrl(c.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline btn-xs link-chip"
                            title={c.reportPdfPath}
                          >
                            PDF
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => startEdit(c)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => handleDelete(c)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {reportCustomer && (
        <ReportModal
          customer={reportCustomer}
          onClose={() => setReportCustomer(null)}
          onReportSaved={(updated) => {
            if (updated) {
              setReportCustomer(updated);
              setLastSavedCustomer((prev) => (prev?.id === updated.id ? updated : prev));
              onCustomerSaved?.(updated, true);
            }
          }}
          notify={notify}
        />
      )}
    </div>
  );
}
