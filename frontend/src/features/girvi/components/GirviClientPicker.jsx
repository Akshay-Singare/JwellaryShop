import { useEffect, useState } from 'react';
import { api } from '../../../api';
import GirviClientAvatar from './GirviClientAvatar';

/**
 * Search-and-select saved Girvi client widget inside New Girvi modal.
 * Selecting a client auto-fills name, phone, address, Aadhaar, guarantor & photo.
 */
export default function GirviClientPicker({ selectedClient, onSelect, onClear, onAddNew }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .searchGirviClients(query)
        .then((res) => {
          if (active) setResults(Array.isArray(res) ? res : []);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (selectedClient) {
    return (
      <div className="girvi-selected-client">
        <div className="girvi-selected-client-info">
          <GirviClientAvatar
            clientId={selectedClient.id}
            hasPhoto={Boolean(selectedClient.hasPhoto)}
            name={selectedClient.fullName}
            size={50}
          />
          <div>
            <strong>{selectedClient.fullName}</strong>
            <div className="girvi-cell-sub">
              {selectedClient.mobileNumber || 'No phone'}
              {selectedClient.address ? ` · ${selectedClient.address}` : ''}
            </div>
            <span className="girvi-linked-chip">Linked Client · Photo reused automatically</span>
          </div>
        </div>
        <button type="button" className="btn btn-outline btn-xs" onClick={onClear}>
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="girvi-client-picker">
      <div className="girvi-client-picker-row">
        <div className="girvi-picker-input-wrap">
          <input
            type="search"
            className="input"
            placeholder="Search saved client by name or 10-digit phone..."
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
          />
          {open && (
            <div className="girvi-picker-dropdown" role="listbox">
              {loading ? (
                <div className="girvi-picker-empty">Searching saved clients...</div>
              ) : results.length > 0 ? (
                results.map((client) => (
                  <button
                    key={client.id}
                    type="button"
                    className="girvi-picker-option"
                    onClick={() => {
                      onSelect?.(client);
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    <GirviClientAvatar
                      clientId={client.id}
                      hasPhoto={Boolean(client.hasPhoto)}
                      name={client.fullName}
                      size={38}
                    />
                    <div className="girvi-picker-option-text">
                      <strong>{client.fullName}</strong>
                      <span>
                        {client.mobileNumber || 'No phone'}
                        {client.activePledgeCount > 0
                          ? ` · ${client.activePledgeCount} active`
                          : ''}
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="girvi-picker-empty">
                  No saved client found. Click <strong>+ New Client</strong> to save once with photo.
                </div>
              )}
              <button
                type="button"
                className="girvi-picker-close"
                onClick={() => setOpen(false)}
              >
                Close list
              </button>
            </div>
          )}
        </div>
        <button type="button" className="btn btn-gold btn-sm" onClick={onAddNew}>
          + New Client
        </button>
      </div>
    </div>
  );
}
