import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { formatCurrency, formatDateTime } from '../utils/format';
import { calcSavingsExact } from '../utils/pricing';
import ReportModal from './ReportModal';
import WhatsAppIcon from './WhatsAppIcon';

const PAGE_SIZE = 10;

export default function DashboardView({
  onNavigate,
  onEditCustomer,
  onCustomerDeleted,
  onConnectionChange,
  refreshKey,
  notify,
}) {
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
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

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [reportCustomer, setReportCustomer] = useState(null);

  const loadTotal = useCallback(async () => {
    try {
      const res = await api.getDashboard();
      setTotalCustomers(res?.totalCustomers ?? 0);
      onConnectionChange?.(true);
    } catch (err) {
      if (err.isNetworkError) onConnectionChange?.(false);
    }
  }, [onConnectionChange]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getCustomersPage({
        search,
        includeInactive: false,
        page,
        size: PAGE_SIZE,
      });
      const content = res?.content || [];
      if (content.length === 0 && page > 0 && (res?.totalElements || 0) > 0) {
        setPage((p) => Math.max(p - 1, 0));
        return;
      }
      setCustomers(content);
      setPagination({
        page: res?.page ?? page,
        size: res?.size ?? PAGE_SIZE,
        totalElements: res?.totalElements ?? content.length,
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
  }, [search, page, onConnectionChange]);

  useEffect(() => {
    const timer = setTimeout(loadTotal, 0);
    return () => clearTimeout(timer);
  }, [loadTotal, refreshKey]);

  useEffect(() => {
    const timer = setTimeout(loadCustomers, 180);
    return () => clearTimeout(timer);
  }, [loadCustomers, refreshKey]);

  const activeCustomers = customers.filter((c) => c.active);
  const activeIdSet = new Set(activeCustomers.map((c) => c.id));
  const selectedActiveIds = selectedIds.filter((id) => activeIdSet.has(id));
  const allActiveSelected =
    activeCustomers.length > 0 && selectedActiveIds.length === activeCustomers.length;

  function toggleSelect(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    if (allActiveSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(activeCustomers.map((c) => c.id));
    }
  }

  async function handleDelete(customer) {
    if (!window.confirm(`Delete customer "${customer.fullName}"?`)) return;
    try {
      await api.deleteCustomer(customer.id);
      notify('Customer deleted.', 'success');
      setSelectedIds((prev) => prev.filter((id) => id !== customer.id));
      onCustomerDeleted?.(customer.id);
      if (selectedCustomer?.id === customer.id) setSelectedCustomer(null);
      await Promise.all([loadCustomers(), loadTotal()]);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleBulkDelete() {
    if (selectedActiveIds.length === 0) return;
    const count = selectedActiveIds.length;
    if (!window.confirm(`Delete ${count} selected customer${count > 1 ? 's' : ''}?`)) return;

    setBulkDeleting(true);
    try {
      const results = await Promise.allSettled(
        selectedActiveIds.map((id) => api.deleteCustomer(id))
      );
      const deletedIds = selectedActiveIds.filter(
        (_, idx) => results[idx].status === 'fulfilled'
      );
      const failedCount = selectedActiveIds.length - deletedIds.length;

      if (deletedIds.length > 0) onCustomerDeleted?.(deletedIds);
      if (selectedCustomer?.id && deletedIds.includes(selectedCustomer.id)) {
        setSelectedCustomer(null);
      }

      setSelectedIds([]);
      await Promise.all([loadCustomers(), loadTotal()]);

      if (failedCount === 0) {
        notify(`Deleted ${deletedIds.length} customer${deletedIds.length > 1 ? 's' : ''}.`, 'success');
      } else {
        notify(
          `Deleted ${deletedIds.length} customer${deletedIds.length > 1 ? 's' : ''}; ${failedCount} failed.`,
          'error'
        );
      }
    } finally {
      setBulkDeleting(false);
    }
  }

  const savedAmount =
    selectedCustomer?.reportTotalPrice != null && selectedCustomer?.reportFinalAmount != null
      ? calcSavingsExact(selectedCustomer.reportTotalPrice, selectedCustomer.reportFinalAmount).savedAmount
      : 0;

  return (
    <div className="view-stack">
      <div className="kpi-grid">
        <div className="kpi-card kpi-card-gold">
          <span className="kpi-label">Total Customers</span>
          <strong className="kpi-value">{totalCustomers}</strong>
        </div>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>All Customers</h2>
            <p className="muted">All saved customer entries</p>
          </div>
          <div className="action-row">
            {selectedActiveIds.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setSelectedIds([])}
                  disabled={bulkDeleting}
                >
                  Clear ({selectedActiveIds.length})
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleBulkDelete}
                  disabled={bulkDeleting}
                >
                  {bulkDeleting
                    ? 'Deleting...'
                    : `Delete Selected (${selectedActiveIds.length})`}
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={() => onNavigate('customers')}
            >
              + Add Customer
            </button>
          </div>
        </div>

        <div className="toolbar">
          <input
            type="search"
            className="input"
            placeholder="Search by name, phone no., or extra info..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
              setSelectedIds([]);
            }}
          />
        </div>

        {error && (
          <div className="error-banner">
            <strong>Could not load customers:</strong> {error}
          </div>
        )}

        {loading ? (
          <div className="state-card">Loading customers...</div>
        ) : customers.length ? (
          <>
            <div className="table-wrap table-responsive-cards">
              <table>
                <thead>
                  <tr>
                    <th className="checkbox-col">
                      <input
                        type="checkbox"
                        checked={allActiveSelected}
                        disabled={activeCustomers.length === 0}
                        onChange={toggleSelectAll}
                        aria-label="Select all customers"
                      />
                    </th>
                    <th>Full Name</th>
                    <th>Phone No.</th>
                    <th>Extra Info</th>
                    <th>Saved Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="checkbox-col" data-label="Select">
                        <input
                          type="checkbox"
                          checked={c.active && selectedActiveIds.includes(c.id)}
                          disabled={!c.active}
                          onChange={() => toggleSelect(c.id)}
                          aria-label={`Select ${c.fullName}`}
                        />
                      </td>
                      <td className="card-cell-name" data-label="Full Name">
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => setSelectedCustomer(c)}
                        >
                          {c.fullName}
                        </button>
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
                      <td data-label="Extra Info">{c.notes || '—'}</td>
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
                            onClick={() => onEditCustomer(c)}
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
                    onClick={() => {
                      setSelectedIds([]);
                      setPage((p) => Math.max(p - 1, 0));
                    }}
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
                    onClick={() => {
                      setSelectedIds([]);
                      setPage((p) => p + 1);
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="muted empty-text">No customers found.</p>
        )}
      </section>

      {selectedCustomer && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Customer Details</h2>
              <p className="muted">Saved information and Pavti pricing</p>
            </div>
            <div className="action-row">
              <button
                type="button"
                className="btn btn-whatsapp btn-sm btn-with-icon"
                onClick={() => setReportCustomer(selectedCustomer)}
              >
                <WhatsAppIcon size={14} />
                <span>Send Pavti</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSelectedCustomer(null)}
              >
                Close
              </button>
            </div>
          </div>

          <div className="profile-content">
            <div className="profile-meta">
              <div>
                <h3>{selectedCustomer.fullName}</h3>
                <p className="muted">
                  {selectedCustomer.mobileNumber || 'No phone number'}
                  {selectedCustomer.notes ? ` · ${selectedCustomer.notes}` : ''}
                  {selectedCustomer.createdAt
                    ? ` · Saved ${formatDateTime(selectedCustomer.createdAt)}`
                    : ''}
                </p>
              </div>
              <div className="profile-stats">
                <div>
                  <span className="kpi-label">Item</span>
                  <strong>{selectedCustomer.reportItemName || '—'}</strong>
                </div>
                <div>
                  <span className="kpi-label">Category</span>
                  <strong>{selectedCustomer.reportCategory || '—'}</strong>
                </div>
                <div>
                  <span className="kpi-label">Weight</span>
                  <strong>
                    {selectedCustomer.reportWeightGrams != null
                      ? `${selectedCustomer.reportWeightGrams} g`
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span className="kpi-label">Total Price</span>
                  <strong>
                    {selectedCustomer.reportTotalPrice != null
                      ? formatCurrency(selectedCustomer.reportTotalPrice)
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span className="kpi-label">Final Amount</span>
                  <strong>
                    {selectedCustomer.reportFinalAmount != null
                      ? formatCurrency(selectedCustomer.reportFinalAmount)
                      : '—'}
                  </strong>
                </div>
                {savedAmount > 0 && (
                  <div>
                    <span className="kpi-label">You Save</span>
                    <strong className="save-pill">{formatCurrency(savedAmount)}</strong>
                  </div>
                )}
              </div>
            </div>
            {selectedCustomer.reportNote && (
              <div className="mj-report-note-inline">{selectedCustomer.reportNote}</div>
            )}
          </div>
        </section>
      )}

      {reportCustomer && (
        <ReportModal
          customer={reportCustomer}
          onClose={() => setReportCustomer(null)}
          onReportSaved={(updated) => {
            if (updated && selectedCustomer?.id === updated.id) {
              setSelectedCustomer(updated);
            }
            loadCustomers();
          }}
          notify={notify}
        />
      )}
    </div>
  );
}
