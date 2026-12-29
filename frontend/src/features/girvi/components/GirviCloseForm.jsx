import { useMemo, useState } from 'react';
import { api } from '../../../api';
import { formatCurrency } from '../../../utils/format';
import { PAYMENT_MODES, calculateInterest, daysBetween, todayIsoDate } from '../girviUtils';
import { validateCloseForm } from '../girviValidation';

export default function GirviCloseForm({
  record,
  busy,
  setBusy,
  setError,
  onUpdated,
  onOpenReceipt,
  notify,
}) {
  const [releaseDate, setReleaseDate] = useState(todayIsoDate());
  const initialDays = daysBetween(record.pledgeDate, todayIsoDate());
  const initialInterest = calculateInterest(
    record.remainingPrincipal,
    record.interestRateMonthly,
    initialDays,
    record.interestCalcMode
  );
  const initialPendingInterest = Math.max(
    Math.round((initialInterest - Number(record.interestPaid || 0)) * 100) / 100,
    0
  );

  const [settlementInterest, setSettlementInterest] = useState(String(initialInterest));
  const [settlementDiscount, setSettlementDiscount] = useState('0');
  const [finalPaymentAmount, setFinalPaymentAmount] = useState(
    String(Math.round((Number(record.remainingPrincipal || 0) + initialPendingInterest) * 100) / 100)
  );
  const [closePayMode, setClosePayMode] = useState('CASH');
  const [closeNote, setCloseNote] = useState('Gold returned in good condition');
  const [fieldErrors, setFieldErrors] = useState({});

  const liveCalc = useMemo(() => {
    const days = daysBetween(record.pledgeDate, releaseDate);
    const interest = calculateInterest(
      record.remainingPrincipal,
      record.interestRateMonthly,
      days,
      record.interestCalcMode
    );
    const pendingInterest = Math.max(
      Math.round((interest - Number(record.interestPaid || 0)) * 100) / 100,
      0
    );
    const netPayable = Math.max(
      Math.round((Number(record.remainingPrincipal || 0) + pendingInterest) * 100) / 100,
      0
    );
    return { days, interest, pendingInterest, netPayable };
  }, [
    record.pledgeDate,
    record.remainingPrincipal,
    record.interestRateMonthly,
    record.interestCalcMode,
    record.interestPaid,
    releaseDate,
  ]);

  function recalcPayable(interestVal, discountVal) {
    const pending = Math.max(Number(interestVal || 0) - Number(record.interestPaid || 0), 0);
    const payable = Math.max(
      Math.round((Number(record.remainingPrincipal || 0) + pending - Number(discountVal || 0)) * 100) / 100,
      0
    );
    setFinalPaymentAmount(String(payable));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const errs = validateCloseForm({
      releaseDate,
      pledgeDate: record.pledgeDate,
      settlementInterest,
      settlementDiscount,
      finalPaymentAmount,
    });
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted settlement fields.');
      return;
    }
    if (!window.confirm(`Mark ${record.receiptNo} as CLOSED and confirm gold is returned to ${record.clientName}?`)) {
      return;
    }

    setFieldErrors({});
    setBusy(true);
    try {
      const updated = await api.closeGirvi(record.id, {
        releaseDate,
        settlementInterest: Number(settlementInterest || 0),
        settlementDiscount: Number(settlementDiscount || 0),
        finalPaymentAmount: Number(finalPaymentAmount || 0),
        paymentMode: closePayMode,
        note: closeNote.trim() || null,
      });
      notify?.('Girvi closed and gold marked as returned!', 'success');
      onUpdated?.(updated);
      onOpenReceipt?.(updated, 'release');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="girvi-section" onSubmit={handleSubmit} noValidate>
      <h3 className="girvi-section-title">Settle &amp; Return Gold (सोडवणूक)</h3>

      <div className="girvi-calc-box">
        <div>
          <strong>{liveCalc.days} days</strong> elapsed · Suggested interest:{' '}
          <strong>{formatCurrency(liveCalc.interest)}</strong> · Suggested payable now:{' '}
          <strong>{formatCurrency(liveCalc.netPayable)}</strong>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-xs"
          onClick={() => {
            setSettlementInterest(String(liveCalc.interest));
            recalcPayable(liveCalc.interest, settlementDiscount);
          }}
        >
          Apply Suggested
        </button>
      </div>

      <div className="girvi-grid">
        <div className="field">
          <label htmlFor="gc-date">Release Date *</label>
          <input
            id="gc-date"
            type="date"
            min={record.pledgeDate || undefined}
            required
            className={`input ${fieldErrors.releaseDate ? 'girvi-input-error' : ''}`}
            value={releaseDate}
            onChange={(e) => {
              setReleaseDate(e.target.value);
              setFieldErrors((p) => ({ ...p, releaseDate: undefined }));
            }}
          />
          {fieldErrors.releaseDate && <span className="field-error">{fieldErrors.releaseDate}</span>}
        </div>

        <div className="field">
          <label htmlFor="gc-interest">Final Total Interest (₹)</label>
          <input
            id="gc-interest"
            type="number"
            step="0.01"
            min="0"
            className="input"
            value={settlementInterest}
            onChange={(e) => {
              setSettlementInterest(e.target.value);
              recalcPayable(e.target.value, settlementDiscount);
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="gc-discount">Discount (₹)</label>
          <input
            id="gc-discount"
            type="number"
            step="0.01"
            min="0"
            className="input"
            value={settlementDiscount}
            onChange={(e) => {
              setSettlementDiscount(e.target.value);
              recalcPayable(settlementInterest, e.target.value);
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="gc-final">Final Cash/UPI Received Now (₹) *</label>
          <input
            id="gc-final"
            type="number"
            step="0.01"
            min="0"
            required
            className={`input ${fieldErrors.finalPaymentAmount ? 'girvi-input-error' : ''}`}
            value={finalPaymentAmount}
            onChange={(e) => {
              setFinalPaymentAmount(e.target.value);
              setFieldErrors((p) => ({ ...p, finalPaymentAmount: undefined }));
            }}
          />
          {fieldErrors.finalPaymentAmount && <span className="field-error">{fieldErrors.finalPaymentAmount}</span>}
        </div>

        <div className="field">
          <label htmlFor="gc-mode">Payment Mode *</label>
          <select
            id="gc-mode"
            className="input"
            value={closePayMode}
            onChange={(e) => setClosePayMode(e.target.value)}
          >
            {PAYMENT_MODES.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>

        <div className="field girvi-col-span-all">
          <label htmlFor="gc-note">Release Note</label>
          <input
            id="gc-note"
            className="input"
            value={closeNote}
            onChange={(e) => setCloseNote(e.target.value)}
          />
        </div>
      </div>

      <div className="action-row" style={{ justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn-gold btn-sm" disabled={busy}>
          {busy ? 'Closing...' : 'Confirm Gold Returned & Generate Receipt'}
        </button>
      </div>
    </form>
  );
}
