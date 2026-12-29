import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { formatCurrency } from '../../utils/format';
import PendingInterestRow from './components/PendingInterestRow';
import { DEFAULT_SHOP, resolveShopInfo } from './girviUtils';
import {
  buildInterestReminderWhatsAppUrl,
  formatBillingMonth,
} from './pendingInterestUtils';
import './Girvi.css';

export default function PendingInterestView({ onConnectionChange, refreshKey, notify }) {
  const [entries, setEntries] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [shop, setShop] = useState(DEFAULT_SHOP);

  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        if (res) setShop(resolveShopInfo(res));
      })
      .catch(() => {
        // Fallback to default shop info
      });
  }, []);

  const loadPending = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPendingInterests(search);
      setEntries(Array.isArray(res) ? res : []);
      onConnectionChange?.(true);
    } catch (err) {
      setError(err.message);
      if (err.isNetworkError) onConnectionChange?.(false);
    } finally {
      setLoading(false);
    }
  }, [search, onConnectionChange]);

  useEffect(() => {
    const timer = setTimeout(loadPending, 140);
    return () => clearTimeout(timer);
  }, [loadPending, refreshKey]);

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await api.generatePendingInterests();
      notify?.(res?.message || 'Checked monthly pending interest.', 'success');
      await loadPending();
    } catch (err) {
      notify?.(err.message || 'Could not generate pending interest.', 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddInAmount(entry) {
    const msg = `Add ${formatCurrency(entry.interestAmount)} (${formatBillingMonth(entry.billingMonth)} interest) into ${entry.clientName}'s principal amount in database?`;
    if (!window.confirm(msg)) return;
    setBusyId(entry.id);
    try {
      const res = await api.addPendingInterestToPrincipal(entry.id);
      notify?.(
        `Added to amount! Updated principal: ${formatCurrency(res?.updatedPrincipalAmount)}`,
        'success'
      );
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (err) {
      notify?.(err.message || 'Failed to add interest in amount.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkPaid(entry) {
    const msg = `Mark ${formatCurrency(entry.interestAmount)} (${formatBillingMonth(entry.billingMonth)}) as PAID for ${entry.clientName}?\n\nThis will NOT add the interest into the principal amount and will remove it from this list.`;
    if (!window.confirm(msg)) return;
    setBusyId(entry.id);
    try {
      await api.markPendingInterestPaid(entry.id);
      notify?.('Marked as paid & removed from pending interest list.', 'success');
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (err) {
      notify?.(err.message || 'Failed to mark interest as paid.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  function handleSendReminder(entry) {
    const url = buildInterestReminderWhatsAppUrl(entry, shop);
    window.open(url, '_blank', 'noopener,noreferrer');
    notify?.(`Opened WhatsApp reminder for ${entry.clientName}.`, 'info');
  }

  const totalPendingAmount = entries.reduce(
    (sum, item) => sum + (Number(item.interestAmount) || 0),
    0
  );

  return (
    <div className="view-stack">
      <div className="girvi-kpi-grid">
        <div className="kpi-card kpi-card-gold">
          <span className="kpi-label">Pending Entries</span>
          <strong className="kpi-value">{entries.length}</strong>
          <span className="girvi-kpi-sub">Generated on the 1st of every month</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Total Pending Interest</span>
          <strong className="kpi-value">{formatCurrency(totalPendingAmount)}</strong>
          <span className="girvi-kpi-sub">Across all active pledges</span>
        </div>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Pending Interest (प्रलंबित व्याज)</h2>
            <p className="muted">
              Monthly interest generated automatically on the 1st of every month (IST)
            </p>
          </div>
          <div className="action-row">
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={handleSyncNow}
              disabled={syncing}
            >
              {syncing ? 'Checking...' : 'Check / Generate Now'}
            </button>
          </div>
        </div>

        <div className="toolbar">
          <input
            type="search"
            className="input"
            placeholder="Search by client name, mobile, receipt no., packet no., item, or month..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && (
          <div className="error-banner">
            <strong>Could not load pending interest:</strong> {error}
          </div>
        )}

        {loading ? (
          <div className="state-card">Loading pending interest...</div>
        ) : entries.length ? (
          <div className="table-wrap table-responsive-cards">
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Item / Receipt</th>
                  <th>Month</th>
                  <th>Pending Interest</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <PendingInterestRow
                    key={entry.id}
                    entry={entry}
                    busy={busyId === entry.id}
                    onAddInAmount={handleAddInAmount}
                    onMarkPaid={handleMarkPaid}
                    onSendReminder={handleSendReminder}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted empty-text">
            No pending monthly interest right now. Entries are generated automatically on the 1st of every month for active pledges older than that month.
          </p>
        )}
      </section>
    </div>
  );
}
