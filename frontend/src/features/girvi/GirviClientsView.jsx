import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import GirviClientAvatar from './components/GirviClientAvatar';
import GirviClientFormModal from './components/GirviClientFormModal';

const PAGE_SIZE = 10;

export default function GirviClientsView({ onConnectionChange, onCreateGirviForClient, refreshKey, notify }) {
  const [clients, setClients] = useState([]);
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
  const [photoRefresh, setPhotoRefresh] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getGirviClientsPage({ search, page, size: PAGE_SIZE });
      setClients(res?.content || []);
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
  }, [search, page, onConnectionChange]);

  useEffect(() => {
    const timer = setTimeout(loadClients, 150);
    return () => clearTimeout(timer);
  }, [loadClients, refreshKey]);

  function handleSaved() {
    setFormOpen(false);
    setEditingClient(null);
    setPhotoRefresh((n) => n + 1);
    loadClients();
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Saved Girvi Clients (ग्राहक यादी)</h2>
          <p className="muted">Add a client &amp; photo once — reuse automatically for unlimited Girvi entries</p>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn btn-gold btn-sm"
            onClick={() => {
              setEditingClient(null);
              setFormOpen(true);
            }}
          >
            + Add Client
          </button>
        </div>
      </div>

      <div className="toolbar">
        <input
          type="search"
          className="input"
          placeholder="Search saved clients by name or 10-digit mobile number..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </div>

      {error && (
        <div className="error-banner">
          <strong>Could not load clients:</strong> {error}
        </div>
      )}

      {loading ? (
        <div className="state-card">Loading saved clients...</div>
      ) : clients.length ? (
        <>
          <div className="table-wrap table-responsive-cards">
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Phone / Address</th>
                  <th>ID Proof</th>
                  <th>Pledges</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td className="card-cell-name" data-label="Client">
                      <div className="girvi-client-cell">
                        <GirviClientAvatar
                          clientId={c.id}
                          hasPhoto={Boolean(c.hasPhoto)}
                          name={c.fullName}
                          size={44}
                          refreshToken={photoRefresh}
                        />
                        <div>
                          <div className="girvi-cell-primary">{c.fullName}</div>
                          {c.guarantorName && (
                            <div className="girvi-cell-sub">Ref: {c.guarantorName}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td data-label="Phone / Address">
                      <div className="girvi-cell-primary">
                        {c.mobileNumber ? (
                          <a className="phone-tap-link" href={`tel:${c.mobileNumber}`}>
                            {c.mobileNumber}
                          </a>
                        ) : (
                          '—'
                        )}
                      </div>
                      <div className="girvi-cell-sub">{c.address || '—'}</div>
                    </td>
                    <td data-label="ID Proof">
                      <div className="girvi-cell-primary">{c.idProofNumber || '—'}</div>
                      <div className="girvi-cell-sub">{c.idProofType || ''}</div>
                    </td>
                    <td data-label="Pledges">
                      <span className="girvi-status-badge girvi-status-partial">
                        {c.activePledgeCount || 0} active
                      </span>
                      <div className="girvi-cell-sub">{c.totalPledgeCount || 0} total</div>
                    </td>
                    <td className="card-cell-actions" data-label="Actions">
                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-gold btn-xs"
                          onClick={() => onCreateGirviForClient?.(c)}
                        >
                          + New Girvi
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => {
                            setEditingClient(c);
                            setFormOpen(true);
                          }}
                        >
                          Edit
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
          No saved Girvi clients yet. Click &ldquo;+ Add Client&rdquo; to save a client with photo once.
        </p>
      )}

      {formOpen && (
        <GirviClientFormModal
          client={editingClient}
          onClose={() => {
            setFormOpen(false);
            setEditingClient(null);
          }}
          onSaved={handleSaved}
          notify={notify}
        />
      )}
    </section>
  );
}
