import { useMemo, useState } from 'react';
import { api } from '../../api';
import GirviInterestPreview from './components/GirviInterestPreview';
import {
  ID_PROOF_TYPES,
  METAL_OPTIONS,
  PAYMENT_MODES,
  calculateInterest,
  daysBetween,
  todayIsoDate,
} from './girviUtils';
import {
  sanitizeAadhaarInput,
  sanitizePhoneInput,
  validateGirviForm,
} from './girviValidation';

function createInitialForm(record) {
  if (!record) {
    return {
      receiptNo: '',
      clientName: '',
      mobileNumber: '',
      address: '',
      idProofType: 'Aadhaar Card',
      idProofNumber: '',
      guarantorName: '',
      guarantorPhone: '',
      metalType: 'GOLD',
      itemName: '',
      purity: '',
      grossWeightGrams: '',
      netWeightGrams: '',
      estimatedValue: '',
      packetNo: '',
      principalAmount: '',
      paymentMode: 'CASH',
      interestRateMonthly: '2',
      interestCalcMode: 'DAILY',
      pledgeDate: todayIsoDate(),
      dueDate: '',
      notes: '',
    };
  }

  return {
    receiptNo: record.receiptNo || '',
    clientName: record.clientName || '',
    mobileNumber: record.mobileNumber || '',
    address: record.address || '',
    idProofType: record.idProofType || 'Aadhaar Card',
    idProofNumber: record.idProofNumber || '',
    guarantorName: record.guarantorName || '',
    guarantorPhone: record.guarantorPhone || '',
    metalType: record.metalType || 'GOLD',
    itemName: record.itemName || '',
    purity: record.purity || '',
    grossWeightGrams: record.grossWeightGrams ?? '',
    netWeightGrams: record.netWeightGrams ?? '',
    estimatedValue: record.estimatedValue ?? '',
    packetNo: record.packetNo || '',
    principalAmount: record.principalAmount ?? '',
    paymentMode: record.paymentMode || 'CASH',
    interestRateMonthly: record.interestRateMonthly ?? '0',
    interestCalcMode: record.interestCalcMode || 'DAILY',
    pledgeDate: record.pledgeDate || todayIsoDate(),
    dueDate: record.dueDate || '',
    notes: record.notes || '',
  };
}

export default function GirviFormModal({ record, onClose, onSaved, notify }) {
  const isEdit = Boolean(record?.id);
  const [form, setForm] = useState(() => createInitialForm(record));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  function updateField(key, value) {
    let nextValue = value;
    if (key === 'mobileNumber' || key === 'guarantorPhone') {
      nextValue = sanitizePhoneInput(value);
    } else if (key === 'idProofNumber' && form.idProofType === 'Aadhaar Card') {
      nextValue = sanitizeAadhaarInput(value);
    }

    setForm((prev) => {
      if (key === 'idProofType' && nextValue === 'Aadhaar Card') {
        return { ...prev, idProofType: nextValue, idProofNumber: sanitizeAadhaarInput(prev.idProofNumber) };
      }
      return { ...prev, [key]: nextValue };
    });

    setFieldErrors((prev) => {
      if (!prev[key] && !(key === 'grossWeightGrams' && prev.netWeightGrams)) return prev;
      const copy = { ...prev };
      delete copy[key];
      if (key === 'grossWeightGrams') delete copy.netWeightGrams;
      if (key === 'pledgeDate') delete copy.dueDate;
      if (key === 'idProofType') delete copy.idProofNumber;
      return copy;
    });
  }

  function toNumOrNull(value) {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const validationErrors = validateGirviForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError('Please fix the highlighted fields before saving.');
      return;
    }

    setFieldErrors({});
    setSaving(true);

    const payload = {
      receiptNo: form.receiptNo.trim() || null,
      clientName: form.clientName.trim(),
      mobileNumber: form.mobileNumber.trim() || null,
      address: form.address.trim() || null,
      idProofType: form.idProofNumber.trim() ? form.idProofType : null,
      idProofNumber: form.idProofNumber.trim() || null,
      guarantorName: form.guarantorName.trim() || null,
      guarantorPhone: form.guarantorPhone.trim() || null,
      metalType: form.metalType,
      itemName: form.itemName.trim(),
      purity: form.purity.trim() || null,
      grossWeightGrams: toNumOrNull(form.grossWeightGrams),
      netWeightGrams: toNumOrNull(form.netWeightGrams),
      estimatedValue: toNumOrNull(form.estimatedValue),
      packetNo: form.packetNo.trim() || null,
      principalAmount: Number(form.principalAmount),
      paymentMode: form.paymentMode,
      interestRateMonthly: Number(form.interestRateMonthly === '' ? 0 : form.interestRateMonthly),
      interestCalcMode: form.interestCalcMode,
      pledgeDate: form.pledgeDate,
      dueDate: form.dueDate || null,
      notes: form.notes.trim() || null,
    };

    try {
      const saved = isEdit
        ? await api.updateGirvi(record.id, payload)
        : await api.createGirvi(payload);
      notify?.(
        isEdit ? 'Girvi entry updated successfully.' : `Girvi entry ${saved.receiptNo} saved.`,
        'success'
      );
      onSaved?.(saved, isEdit);
    } catch (err) {
      setError(err.message);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  const interestPreview = useMemo(() => {
    const principal = Number(form.principalAmount);
    const rate = Number(form.interestRateMonthly);
    if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(rate) || rate < 0) {
      return null;
    }

    const monthlyInterest = Math.round(((principal * rate) / 100) * 100) / 100;
    const dailyInterest = Math.round((monthlyInterest / 30) * 100) / 100;

    const hasValidDue =
      Boolean(form.pledgeDate) && Boolean(form.dueDate) && form.dueDate >= form.pledgeDate;
    const days = hasValidDue ? daysBetween(form.pledgeDate, form.dueDate) : null;
    const calculatedInterest = hasValidDue
      ? calculateInterest(principal, rate, days, form.interestCalcMode)
      : null;
    const totalPayable =
      calculatedInterest !== null
        ? Math.round((principal + calculatedInterest) * 100) / 100
        : null;

    return {
      principal,
      rate,
      monthlyInterest,
      dailyInterest,
      hasValidDue,
      days,
      calculatedInterest,
      totalPayable,
    };
  }, [
    form.principalAmount,
    form.interestRateMonthly,
    form.interestCalcMode,
    form.pledgeDate,
    form.dueDate,
  ]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit Girvi Entry' : 'New Girvi Entry'}>
      <div className="girvi-modal">
        <div className="modal-header">
          <div>
            <h2>{isEdit ? `Edit Girvi — ${record.receiptNo}` : 'New Girvi (गिरवी नोंद)'}</h2>
            <p className="muted">Enter client, ornament, money given, and exact interest details manually</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="girvi-modal-body">
            {error && <div className="error-banner">{error}</div>}

            <div className="girvi-section">
              <h3 className="girvi-section-title">1. Client Details (ग्राहकाची माहिती)</h3>
              <div className="girvi-grid">
                <div className="field girvi-col-span-2">
                  <label htmlFor="gv-client">Client Full Name *</label>
                  <input
                    id="gv-client"
                    className={`input ${fieldErrors.clientName ? 'girvi-input-error' : ''}`}
                    required
                    maxLength={120}
                    value={form.clientName}
                    onChange={(e) => updateField('clientName', e.target.value)}
                    placeholder="Full name"
                  />
                  {fieldErrors.clientName && <span className="field-error">{fieldErrors.clientName}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gv-mobile">Mobile Number</label>
                  <input
                    id="gv-mobile"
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
                  <label htmlFor="gv-address">Address</label>
                  <input
                    id="gv-address"
                    className="input"
                    value={form.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Village / Area / City"
                  />
                </div>

                <div className="field">
                  <label htmlFor="gv-id-type">ID Proof Type</label>
                  <select
                    id="gv-id-type"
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
                  <label htmlFor="gv-id-no">
                    {form.idProofType === 'Aadhaar Card'
                      ? 'Aadhaar Number (12 digits)'
                      : form.idProofType === 'PAN Card'
                      ? 'PAN Number'
                      : 'ID Proof Number'}
                  </label>
                  <input
                    id="gv-id-no"
                    type="text"
                    inputMode={form.idProofType === 'Aadhaar Card' ? 'numeric' : 'text'}
                    maxLength={form.idProofType === 'Aadhaar Card' ? 12 : form.idProofType === 'PAN Card' ? 10 : 60}
                    className={`input ${fieldErrors.idProofNumber ? 'girvi-input-error' : ''}`}
                    value={form.idProofNumber}
                    onChange={(e) => updateField('idProofNumber', e.target.value)}
                    placeholder={
                      form.idProofType === 'Aadhaar Card'
                        ? 'Enter 12-digit Aadhaar number'
                        : form.idProofType === 'PAN Card'
                        ? 'ABCDE1234F'
                        : 'Enter ID proof number'
                    }
                  />
                  {fieldErrors.idProofNumber && <span className="field-error">{fieldErrors.idProofNumber}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gv-packet">Packet / Locker No.</label>
                  <input
                    id="gv-packet"
                    className="input"
                    value={form.packetNo}
                    onChange={(e) => updateField('packetNo', e.target.value)}
                    placeholder="e.g. Box A-12"
                  />
                </div>

                <div className="field">
                  <label htmlFor="gv-g-name">Guarantor Name (optional)</label>
                  <input
                    id="gv-g-name"
                    className="input"
                    value={form.guarantorName}
                    onChange={(e) => updateField('guarantorName', e.target.value)}
                    placeholder="Reference / witness name"
                  />
                </div>

                <div className="field">
                  <label htmlFor="gv-g-phone">Guarantor Phone (optional)</label>
                  <input
                    id="gv-g-phone"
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

            <div className="girvi-section">
              <h3 className="girvi-section-title">2. Pledged Ornament Details (तारण दागिना)</h3>
              <div className="girvi-grid">
                <div className="field">
                  <label htmlFor="gv-metal">Metal *</label>
                  <select
                    id="gv-metal"
                    className="input"
                    value={form.metalType}
                    onChange={(e) => updateField('metalType', e.target.value)}
                  >
                    {METAL_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="field girvi-col-span-2">
                  <label htmlFor="gv-item">Item / Ornament Name *</label>
                  <input
                    id="gv-item"
                    maxLength={200}
                    className={`input ${fieldErrors.itemName ? 'girvi-input-error' : ''}`}
                    required
                    value={form.itemName}
                    onChange={(e) => updateField('itemName', e.target.value)}
                    placeholder="e.g. Gold Mangalsutra, Chain, Ring, Bangles"
                  />
                  {fieldErrors.itemName && <span className="field-error">{fieldErrors.itemName}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gv-purity">Purity</label>
                  <input
                    id="gv-purity"
                    type="text"
                    maxLength={30}
                    className="input"
                    value={form.purity}
                    onChange={(e) => updateField('purity', e.target.value)}
                    placeholder={form.metalType === 'SILVER' ? 'e.g. 925, 80%, 70 touch' : 'e.g. 22K, 916, 24K, 85%'}
                  />
                </div>

                <div className="field">
                  <label htmlFor="gv-gross">Gross Weight (g)</label>
                  <input
                    id="gv-gross"
                    type="number"
                    step="0.001"
                    min="0"
                    max="10000"
                    className={`input ${fieldErrors.grossWeightGrams ? 'girvi-input-error' : ''}`}
                    value={form.grossWeightGrams}
                    onChange={(e) => updateField('grossWeightGrams', e.target.value)}
                    placeholder="e.g. 12.500"
                  />
                  {fieldErrors.grossWeightGrams && <span className="field-error">{fieldErrors.grossWeightGrams}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gv-net">Net Weight (g)</label>
                  <input
                    id="gv-net"
                    type="number"
                    step="0.001"
                    min="0"
                    max="10000"
                    className={`input ${fieldErrors.netWeightGrams ? 'girvi-input-error' : ''}`}
                    value={form.netWeightGrams}
                    onChange={(e) => updateField('netWeightGrams', e.target.value)}
                    placeholder="After stone/lac deduction"
                  />
                  {fieldErrors.netWeightGrams && <span className="field-error">{fieldErrors.netWeightGrams}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gv-est">Estimated Value (₹)</label>
                  <input
                    id="gv-est"
                    type="number"
                    step="0.01"
                    min="0"
                    className={`input ${fieldErrors.estimatedValue ? 'girvi-input-error' : ''}`}
                    value={form.estimatedValue}
                    onChange={(e) => updateField('estimatedValue', e.target.value)}
                    placeholder="Market value on pledge day"
                  />
                  {fieldErrors.estimatedValue && <span className="field-error">{fieldErrors.estimatedValue}</span>}
                </div>
              </div>
            </div>

            <div className="girvi-section">
              <h3 className="girvi-section-title">3. Money Given &amp; Interest Terms (रक्कम व व्याज)</h3>
              <div className="girvi-grid">
                <div className="field">
                  <label htmlFor="gv-principal">Principal Amount Given (₹) *</label>
                  <input
                    id="gv-principal"
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    className={`input ${fieldErrors.principalAmount ? 'girvi-input-error' : ''}`}
                    value={form.principalAmount}
                    onChange={(e) => updateField('principalAmount', e.target.value)}
                    placeholder="e.g. 50000"
                  />
                  {fieldErrors.principalAmount && <span className="field-error">{fieldErrors.principalAmount}</span>}
                </div>

                <div className="field">
                  <label htmlFor="gv-mode">Given Via *</label>
                  <select
                    id="gv-mode"
                    className="input"
                    value={form.paymentMode}
                    onChange={(e) => updateField('paymentMode', e.target.value)}
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="gv-rate">Monthly Interest Rate (%) *</label>
                  <input
                    id="gv-rate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="25"
                    required
                    className={`input ${fieldErrors.interestRateMonthly ? 'girvi-input-error' : ''}`}
                    value={form.interestRateMonthly}
                    onChange={(e) => updateField('interestRateMonthly', e.target.value)}
                    placeholder="e.g. 1.5, 2, or 0"
                  />
                  {fieldErrors.interestRateMonthly && <span className="field-error">{fieldErrors.interestRateMonthly}</span>}
                </div>

                <div className="girvi-grid-2 girvi-col-span-all">
                  <div className="field">
                    <label htmlFor="gv-pledge-date">Pledge Date *</label>
                    <input
                      id="gv-pledge-date"
                      type="date"
                      required
                      className={`input ${fieldErrors.pledgeDate ? 'girvi-input-error' : ''}`}
                      value={form.pledgeDate}
                      onChange={(e) => updateField('pledgeDate', e.target.value)}
                    />
                    {fieldErrors.pledgeDate && <span className="field-error">{fieldErrors.pledgeDate}</span>}
                  </div>

                  <div className="field">
                    <label htmlFor="gv-due-date">Expected Return Date (optional)</label>
                    <input
                      id="gv-due-date"
                      type="date"
                      min={form.pledgeDate || undefined}
                      className={`input ${fieldErrors.dueDate ? 'girvi-input-error' : ''}`}
                      value={form.dueDate}
                      onChange={(e) => updateField('dueDate', e.target.value)}
                    />
                    {fieldErrors.dueDate && <span className="field-error">{fieldErrors.dueDate}</span>}
                  </div>
                </div>

                <GirviInterestPreview preview={interestPreview} />

                <div className="field girvi-col-span-all">
                  <label htmlFor="gv-notes">Notes / Ornament Condition</label>
                  <textarea
                    id="gv-notes"
                    rows="2"
                    className="input"
                    value={form.notes}
                    onChange={(e) => updateField('notes', e.target.value)}
                    placeholder="e.g. 1 small stone missing, black beads intact, lock working..."
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="girvi-modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-gold" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Update Entry' : 'Save Girvi Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
