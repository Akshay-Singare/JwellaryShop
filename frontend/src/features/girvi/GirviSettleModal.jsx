import { useState } from 'react';
import { api } from '../../api';
import { formatCurrency, formatDate } from '../../utils/format';
import GirviAddPaymentForm from './components/GirviAddPaymentForm';
import GirviCloseForm from './components/GirviCloseForm';
import GirviPaymentHistory from './components/GirviPaymentHistory';
import { STATUS_LABELS } from './girviUtils';

export default function GirviSettleModal({ record, onClose, onUpdated, onOpenReceipt, notify }) {
  const isClosed = record.status === 'CLOSED';
  const [mode, setMode] = useState(isClosed ? 'history' : 'payment');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleDeletePayment(paymentId) {
    if (!window.confirm('Delete this payment entry?')) return;
    setError('');
    setBusy(true);
    try {
      const updated = await api.deleteGirviPayment(record.id, paymentId);
      notify?.('Payment entry removed.', 'success');
      onUpdated?.(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const payments = record.payments || [];
  const originalPrincipal = Number(record.principalAmount || 0) + Number(record.principalPaid || 0);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Girvi Payments and Release">
      <div className="girvi-modal">
        <div className="modal-header">
          <div>
            <h2>{record.clientName} — {record.receiptNo}</h2>
            <p className="muted">
              {record.itemName} · Pledge: {formatDate(record.pledgeDate)} · Rate: {Number(record.interestRateMonthly)}% / month
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="girvi-modal-body">
          <div className="girvi-summary-strip">
            <div className="girvi-summary-item">
              <span>Status</span>
              <strong>{STATUS_LABELS[record.status] || record.status}</strong>
            </div>
            <div className="girvi-summary-item">
              <span>Current Principal</span>
              <strong>{formatCurrency(record.remainingPrincipal)}</strong>
            </div>
            <div className="girvi-summary-item">
              <span>Interest Paid</span>
              <strong>{formatCurrency(record.interestPaid)}</strong>
            </div>
            <div className="girvi-summary-item">
              <span>Principal Paid</span>
              <strong>{formatCurrency(record.principalPaid)}</strong>
            </div>
            <div className="girvi-summary-item">
              <span>Original Given</span>
              <strong>{formatCurrency(originalPrincipal)}</strong>
            </div>
            <div className="girvi-summary-item">
              <span>Total Paid So Far</span>
              <strong>{formatCurrency(record.totalPaid)}</strong>
            </div>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <div className="girvi-tabs">
            {!isClosed && (
              <>
                <button
                  type="button"
                  className={`girvi-pill ${mode === 'payment' ? 'active' : ''}`}
                  onClick={() => setMode('payment')}
                >
                  + Add Payment
                </button>
                <button
                  type="button"
                  className={`girvi-pill ${mode === 'close' ? 'active' : ''}`}
                  onClick={() => setMode('close')}
                >
                  Return Gold &amp; Close
                </button>
              </>
            )}
            <button
              type="button"
              className={`girvi-pill ${mode === 'history' ? 'active' : ''}`}
              onClick={() => setMode('history')}
            >
              Payment History ({payments.length})
            </button>
          </div>

          {!isClosed && mode === 'payment' && (
            <GirviAddPaymentForm
              record={record}
              busy={busy}
              setBusy={setBusy}
              setError={setError}
              onUpdated={onUpdated}
              notify={notify}
            />
          )}

          {!isClosed && mode === 'close' && (
            <GirviCloseForm
              record={record}
              busy={busy}
              setBusy={setBusy}
              setError={setError}
              onUpdated={onUpdated}
              onOpenReceipt={onOpenReceipt}
              notify={notify}
            />
          )}

          {mode === 'history' && (
            <GirviPaymentHistory
              payments={payments}
              isClosed={isClosed}
              busy={busy}
              onDelete={handleDeletePayment}
            />
          )}
        </div>

        <div className="girvi-modal-footer">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onOpenReceipt?.(record, isClosed ? 'release' : 'pledge')}
          >
            {isClosed ? 'Release Receipt PDF' : 'Pledge Receipt PDF'}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
