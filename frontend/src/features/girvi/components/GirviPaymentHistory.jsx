import { formatCurrency, formatDate } from '../../../utils/format';
import { formatBillingMonth } from '../pendingInterestUtils';

export default function GirviPaymentHistory({ payments, isClosed, busy, onDelete }) {
  return (
    <div className="girvi-section">
      <h3 className="girvi-section-title">All Payments</h3>
      {payments.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>No payments recorded yet.</p>
      ) : (
        <div className="girvi-payment-list">
          {payments.map((p) => (
            <div key={p.id} className="girvi-payment-row">
              <div>
                <div className="girvi-cell-primary">
                  {formatCurrency(p.amount)} · {p.paymentType.replace('_', ' ')} ({p.paymentMode})
                </div>
                <div className="girvi-cell-sub">
                  {formatDate(p.paymentDate)}
                  {p.billingMonth ? ` · For ${formatBillingMonth(p.billingMonth)}` : ''}
                  {p.note ? ` · ${p.note}` : ''}
                </div>
              </div>
              {!isClosed && (
                <button
                  type="button"
                  className="btn btn-danger btn-xs"
                  disabled={busy}
                  onClick={() => onDelete(p.id)}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
