import { useMemo, useState } from 'react';
import { api } from '../../../api';
import { formatCurrency } from '../../../utils/format';
import { PAYMENT_MODES, PAYMENT_TYPES, todayIsoDate } from '../girviUtils';
import { validatePaymentForm } from '../girviValidation';
import { formatBillingMonth, getNextUnpaidBillingMonth } from '../pendingInterestUtils';

export default function GirviAddPaymentForm({ record, busy, setBusy, setError, onUpdated, notify }) {
  const [payDate, setPayDate] = useState(todayIsoDate());
  const [payAmount, setPayAmount] = useState('');
  const [payType, setPayType] = useState('INTEREST');
  const [payMode, setPayMode] = useState('CASH');
  const [payNote, setPayNote] = useState('');
  const [billingMonth, setBillingMonth] = useState(() =>
    getNextUnpaidBillingMonth(record.payments, record.pledgeDate)
  );
  const [fieldErrors, setFieldErrors] = useState({});

  const monthlyInterestDue = useMemo(() => {
    const p = Number(record.remainingPrincipal || 0);
    const r = Number(record.interestRateMonthly || 0);
    if (p <= 0 || r <= 0) return 0;
    return Math.round(((p * r) / 100) * 100) / 100;
  }, [record.remainingPrincipal, record.interestRateMonthly]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const errs = validatePaymentForm({
      payDate,
      payAmount,
      pledgeDate: record.pledgeDate,
      payType,
      remainingPrincipal: record.remainingPrincipal,
    });
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted payment fields.');
      return;
    }

    setFieldErrors({});
    setBusy(true);
    try {
      const updated = await api.addGirviPayment(record.id, {
        paymentDate: payDate,
        amount: Number(payAmount),
        paymentType: payType,
        paymentMode: payMode,
        note: payNote.trim() || null,
        billingMonth: payType === 'INTEREST' && billingMonth ? billingMonth : null,
      });
      notify?.(
        payType === 'PRINCIPAL'
          ? 'Part principal deducted from principal amount in database!'
          : billingMonth
          ? `Interest saved & ${formatBillingMonth(billingMonth)} marked PAID (won't appear on the 1st).`
          : 'Interest payment recorded successfully.',
        'success'
      );
      setPayAmount('');
      setPayNote('');
      if (payType === 'INTEREST') {
        setBillingMonth(getNextUnpaidBillingMonth(updated?.payments, updated?.pledgeDate));
      }
      onUpdated?.(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="girvi-section" onSubmit={handleSubmit} noValidate>
      <h3 className="girvi-section-title">Record Payment (जमा रक्कम)</h3>

      {payType === 'INTEREST' && monthlyInterestDue > 0 && (
        <div className="girvi-calc-box">
          <div>
            <strong>Monthly Interest to Pay: {formatCurrency(monthlyInterestDue)}</strong>
            {billingMonth && (
              <>
                {' '}· For <strong>{formatBillingMonth(billingMonth)}</strong>
              </>
            )}
            <div className="girvi-cell-sub">
              Paying early automatically marks this month as PAID so it will not appear in Pending Interest on the 1st.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => {
              setPayAmount(String(monthlyInterestDue));
              setFieldErrors((p) => ({ ...p, payAmount: undefined }));
            }}
          >
            Fill {formatCurrency(monthlyInterestDue)}
          </button>
        </div>
      )}

      <div className="girvi-grid-2">
        <div className="field">
          <label htmlFor="gp-date">Payment Date *</label>
          <input
            id="gp-date"
            type="date"
            min={record.pledgeDate || undefined}
            required
            className={`input ${fieldErrors.payDate ? 'girvi-input-error' : ''}`}
            value={payDate}
            onChange={(e) => {
              setPayDate(e.target.value);
              setFieldErrors((p) => ({ ...p, payDate: undefined }));
            }}
          />
          {fieldErrors.payDate && <span className="field-error">{fieldErrors.payDate}</span>}
        </div>

        <div className="field">
          <label htmlFor="gp-amount">Amount Received (₹) *</label>
          <input
            id="gp-amount"
            type="number"
            step="0.01"
            min="1"
            required
            className={`input ${fieldErrors.payAmount ? 'girvi-input-error' : ''}`}
            value={payAmount}
            onChange={(e) => {
              setPayAmount(e.target.value);
              setFieldErrors((p) => ({ ...p, payAmount: undefined }));
            }}
            placeholder="e.g. 2000"
          />
          {fieldErrors.payAmount && <span className="field-error">{fieldErrors.payAmount}</span>}
        </div>

        <div className="field">
          <label htmlFor="gp-type">Payment Type *</label>
          <select
            id="gp-type"
            className="input"
            value={payType}
            onChange={(e) => setPayType(e.target.value)}
          >
            {PAYMENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="gp-mode">Payment Mode *</label>
          <select
            id="gp-mode"
            className="input"
            value={payMode}
            onChange={(e) => setPayMode(e.target.value)}
          >
            {PAYMENT_MODES.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>

        {payType === 'INTEREST' && (
          <div className="field girvi-col-span-all">
            <label htmlFor="gp-month">For Billing Month (skip this month on 1st)</label>
            <input
              id="gp-month"
              type="month"
              className="input"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
            />
          </div>
        )}

        <div className="field girvi-col-span-all">
          <label htmlFor="gp-note">Note (optional)</label>
          <input
            id="gp-note"
            className="input"
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            placeholder="e.g. Paid 2 months interest"
          />
        </div>
      </div>

      <div className="action-row" style={{ justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn-gold btn-sm" disabled={busy}>
          {busy ? 'Saving...' : 'Save Payment'}
        </button>
      </div>
    </form>
  );
}
