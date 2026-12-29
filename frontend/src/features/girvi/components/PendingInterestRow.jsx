import WhatsAppIcon from '../../../components/WhatsAppIcon';
import { formatCurrency } from '../../../utils/format';
import { metalLabel } from '../girviUtils';
import { formatBillingMonth } from '../pendingInterestUtils';

export default function PendingInterestRow({
  entry,
  busy,
  onAddInAmount,
  onMarkPaid,
  onSendReminder,
}) {
  return (
    <tr>
      <td className="card-cell-name" data-label="Client">
        <div className="girvi-cell-primary">{entry.clientName}</div>
        <div className="girvi-cell-sub">
          {entry.mobileNumber ? (
            <a className="phone-tap-link" href={`tel:${entry.mobileNumber}`}>
              {entry.mobileNumber}
            </a>
          ) : (
            'No phone'
          )}
        </div>
      </td>

      <td data-label="Item / Receipt">
        <div className="girvi-cell-primary">
          {entry.itemName} ({metalLabel(entry.metalType)})
        </div>
        <div className="girvi-cell-sub">
          {entry.receiptNo}
          {entry.packetNo ? ` · ${entry.packetNo}` : ''}
        </div>
      </td>

      <td data-label="Month">
        <div className="girvi-cell-primary">{formatBillingMonth(entry.billingMonth)}</div>
        <div className="girvi-cell-sub">
          Principal: {formatCurrency(entry.principalSnapshot)} ({Number(entry.interestRateMonthly)}%)
        </div>
      </td>

      <td data-label="Pending Interest">
        <div className="girvi-cell-primary girvi-pending-amount">
          {formatCurrency(entry.interestAmount)}
        </div>
        <div className="girvi-cell-sub">
          Current DB Amt: {formatCurrency(entry.currentPrincipalAmount)}
        </div>
      </td>

      <td data-label="Status">
        <span className="girvi-status-badge girvi-status-active">PENDING</span>
      </td>

      <td className="card-cell-actions" data-label="Actions">
        <div className="action-row girvi-pending-actions">
          <button
            type="button"
            className="btn btn-outline btn-xs"
            disabled={busy}
            onClick={() => onAddInAmount(entry)}
            title="Add this interest directly into the client's principal amount in DB"
          >
            Add in Amount
          </button>
          <button
            type="button"
            className="btn btn-gold btn-xs"
            disabled={busy}
            onClick={() => onMarkPaid(entry)}
            title="Mark as paid without adding to principal and hide from this list"
          >
            Paid
          </button>
          <button
            type="button"
            className="btn btn-whatsapp btn-xs btn-with-icon"
            disabled={busy}
            onClick={() => onSendReminder(entry)}
          >
            <WhatsAppIcon size={13} />
            <span>Reminder</span>
          </button>
        </div>
      </td>
    </tr>
  );
}
