import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { formatCurrency, formatDate } from '../../utils/format';
import GirviClientAvatar from './components/GirviClientAvatar';
import GirviClientsView from './GirviClientsView';
import GirviFormModal from './GirviFormModal';
import GirviReceiptModal from './GirviReceiptModal';
import GirviSettleModal from './GirviSettleModal';
import { STATUS_LABELS, formatWeight, metalLabel } from './girviUtils';
import './Girvi.css';
import './GirviClients.css';

const PAGE_SIZE = 10;

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PARTIAL', label: 'Partial Paid' },
  { value: 'CLOSED', label: 'Returned / Closed' },
];

export default function GirviView({ onConnectionChange, refreshKey, notify }) {
  const [summary, setSummary] = useState({
    totalActiveCount: 0,
    totalPartialCount: 0,
    totalClosedCount: 0,
    totalPrincipalOutstanding: 0,
    totalGoldNetWeightHeld: 0,
    totalSilverNetWeightHeld: 0,
    totalInterestCollected: 0,
  });
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [pagination, setPagination] = useState({
    page: 0,
    size: PAGE_SIZE,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [activeSubTab, setActiveSubTab] = useState('register');
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [preselectedClient, setPreselectedClient] = useState(null);
  const [settleRecord, setSettleRecord] = useState(null);
  const [receiptState, setReceiptState] = useState(null);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.getGirviSummary();
      if (res) setSummary(res);
      onConnectionChange?.(true);
    } catch (err) {
      if (err.isNetworkError) onConnectionChange?.(false);
    }
  }, [onConnectionChange]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getGirviPage({
        search,
        status: statusFilter || undefined,
        page,
        size: PAGE_SIZE,
      });
      setRecords(res?.content || []);
      setPagination({
        page: res?.page ?? page,
        size: res?.size ?? PAGE_SIZE,
        totalElements: res?.totalElements ?? 0,
        totalPages: res?.totalPages ?? 0,
        first: res?.first ?? page === 0,
        last: res?.last ?? true,
      });
      onConnectionChange?.(true);
    } catch (err) {
      setError(err.message);
      if (err.isNetworkError) onConnectionChange?.(false);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, onConnectionChange]);

  useEffect(() => {
    const timer = setTimeout(loadSummary, 0);
    return () => clearTimeout(timer);
  }, [loadSummary, refreshKey]);

  useEffect(() => {
    const timer = setTimeout(loadRecords, 160);
    return () => clearTimeout(timer);
  }, [loadRecords, refreshKey]);

  async function handleExportBackup() {
    setExporting(true);
    try {
      const blob = await api.downloadGirviExport();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MJ-Girvi-Backup-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify?.('Girvi backup CSV downloaded.', 'success');
    } catch (err) {
      notify?.(err.message || 'Could not export backup.', 'error');
    } finally {
      setExporting(false);
    }
  }

  function handleRecordSaved(saved, wasEdit) {
    setFormOpen(false);
    setEditingRecord(null);
    setPreselectedClient(null);
    loadSummary();
    loadRecords();
    if (!wasEdit && saved) {
      setReceiptState({ record: saved, kind: 'pledge' });
    }
  }

  function handleRecordUpdated(updated) {
    setSettleRecord(updated);
    loadSummary();
    loadRecords();
  }

  const activeTotal = (summary.totalActiveCount || 0) + (summary.totalPartialCount || 0);

  return (
    <div className="view-stack">
      <div className="girvi-kpi-grid">
        <div className="kpi-card kpi-card-gold">
          <span className="kpi-label">Active Girvi</span>
          <strong className="kpi-value">{activeTotal}</strong>
          <span className="girvi-kpi-sub">
            {summary.totalActiveCount} Active · {summary.totalPartialCount} Partial
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Money Given Out</span>
          <strong className="kpi-value">{formatCurrency(summary.totalPrincipalOutstanding)}</strong>
          <span className="girvi-kpi-sub">Outstanding principal</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Gold Held in Shop</span>
          <strong className="kpi-value">{formatWeight(summary.totalGoldNetWeightHeld)}</strong>
          <span className="girvi-kpi-sub">
            Silver held: {formatWeight(summary.totalSilverNetWeightHeld)}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Closed / Returned</span>
          <strong className="kpi-value">{summary.totalClosedCount}</strong>
          <span className="girvi-kpi-sub">
            Interest collected: {formatCurrency(summary.totalInterestCollected)}
          </span>
        </div>
      </div>

      <div className="girvi-subtab-bar">
        <button
          type="button"
          className={`girvi-pill ${activeSubTab === 'register' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('register')}
        >
          Girvi Register (गिरवी यादी)
        </button>
        <button
          type="button"
          className={`girvi-pill ${activeSubTab === 'clients' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('clients')}
        >
          Saved Clients (ग्राहक यादी)
        </button>
      </div>

      {activeSubTab === 'clients' ? (
        <GirviClientsView
          onConnectionChange={onConnectionChange}
          refreshKey={refreshKey}
          notify={notify}
          onCreateGirviForClient={(client) => {
            setEditingRecord(null);
            setPreselectedClient(client);
            setActiveSubTab('register');
            setFormOpen(true);
          }}
        />
      ) : (
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Girvi Register (गिरवी / तारण वही)</h2>
            <p className="muted">Track pledged ornaments, payments, returns, and backup copies safely</p>
          </div>
          <div className="action-row">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleExportBackup}
              disabled={exporting}
            >
              {exporting ? 'Exporting...' : 'Backup CSV'}
            </button>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={() => {
                setEditingRecord(null);
                setFormOpen(true);
              }}
            >
              + New Girvi
            </button>
          </div>
        </div>

        <div className="toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
          <input
            type="search"
            className="input"
            style={{ flex: '1 1 260px' }}
            placeholder="Search by client name, mobile, receipt no., packet no., or item..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          <div className="girvi-filter-row">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value || 'all'}
                type="button"
                className={`girvi-pill ${statusFilter === f.value ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter(f.value);
                  setPage(0);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="error-banner">
            <strong>Could not load Girvi records:</strong> {error}
          </div>
        )}

        {loading ? (
          <div className="state-card">Loading Girvi register...</div>
        ) : records.length ? (
          <>
            <div className="table-wrap table-responsive-cards">
              <table>
                <thead>
                  <tr>
                    <th>Receipt / Date</th>
                    <th>Client</th>
                    <th>Ornament</th>
                    <th>Principal / Rate</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Receipt">
                        <div className="girvi-cell-primary">{r.receiptNo}</div>
                        <div className="girvi-cell-sub">{formatDate(r.pledgeDate)}</div>
                        {r.packetNo && <span className="girvi-packet-chip">{r.packetNo}</span>}
                      </td>
                      <td className="card-cell-name" data-label="Client">
                        <div className="girvi-client-cell">
                          <GirviClientAvatar
                            clientId={r.clientId}
                            hasPhoto={Boolean(r.clientHasPhoto)}
                            name={r.clientName}
                            size={38}
                          />
                          <div>
                            <div className="girvi-cell-primary">{r.clientName}</div>
                            <div className="girvi-cell-sub">
                              {r.mobileNumber ? (
                                <a className="phone-tap-link" href={`tel:${r.mobileNumber}`}>
                                  {r.mobileNumber}
                                </a>
                              ) : (
                                'No phone'
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Ornament">
                        <div className="girvi-cell-primary">{r.itemName}</div>
                        <div className="girvi-cell-sub">
                          {metalLabel(r.metalType)}
                          {r.purity ? ` · ${r.purity}` : ''}
                          {r.netWeightGrams != null ? ` · ${formatWeight(r.netWeightGrams)}` : ''}
                        </div>
                      </td>
                      <td data-label="Amount / Rate">
                        <div className="girvi-cell-primary">{formatCurrency(r.principalAmount)}</div>
                        <div className="girvi-cell-sub">
                          {Number(r.interestRateMonthly)}% / mo
                          {Number(r.principalPaid || 0) > 0
                            ? ` · Paid: ${formatCurrency(r.principalPaid)}`
                            : ''}
                        </div>
                      </td>
                      <td data-label="Status">
                        <span className={`girvi-status-badge girvi-status-${r.status.toLowerCase()}`}>
                          {STATUS_LABELS[r.status] || r.status}
                        </span>
                        {r.releaseDate && (
                          <div className="girvi-cell-sub">Returned {formatDate(r.releaseDate)}</div>
                        )}
                      </td>
                      <td className="card-cell-actions" data-label="Actions">
                        <div className="action-row">
                          <button
                            type="button"
                            className="btn btn-gold btn-xs"
                            onClick={() => setSettleRecord(r)}
                          >
                            {r.status === 'CLOSED' ? 'History' : 'Pay / Release'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() =>
                              setReceiptState({
                                record: r,
                                kind: r.status === 'CLOSED' ? 'release' : 'pledge',
                              })
                            }
                          >
                            PDF
                          </button>
                          {r.status !== 'CLOSED' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => {
                                setEditingRecord(r);
                                setFormOpen(true);
                              }}
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalElements > 0 && (
              <div className="pagination-bar">
                <span className="muted">
                  Showing {pagination.page * pagination.size + 1}–
                  {Math.min((pagination.page + 1) * pagination.size, pagination.totalElements)} of{' '}
                  {pagination.totalElements}
                </span>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pagination.first || loading}
                    onClick={() => setPage((p) => Math.max(p - 1, 0))}
                  >
                    Previous
                  </button>
                  <span className="pagination-indicator">
                    Page {pagination.page + 1} of {Math.max(pagination.totalPages, 1)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pagination.last || loading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="muted empty-text">
            No Girvi entries yet. Click &ldquo;+ New Girvi&rdquo; to add your first record.
          </p>
        )}
      </section>
      )}

      {formOpen && (
        <GirviFormModal
          record={editingRecord}
          initialClient={preselectedClient}
          onClose={() => {
            setFormOpen(false);
            setEditingRecord(null);
            setPreselectedClient(null);
          }}
          onSaved={handleRecordSaved}
          notify={notify}
        />
      )}

      {settleRecord && (
        <GirviSettleModal
          record={settleRecord}
          onClose={() => setSettleRecord(null)}
          onUpdated={handleRecordUpdated}
          onOpenReceipt={(rec, kind) => {
            setSettleRecord(null);
            setReceiptState({ record: rec, kind });
          }}
          notify={notify}
        />
      )}

      {receiptState && (
        <GirviReceiptModal
          record={receiptState.record}
          initialKind={receiptState.kind}
          onClose={() => setReceiptState(null)}
          notify={notify}
        />
      )}
    </div>
  );
}
