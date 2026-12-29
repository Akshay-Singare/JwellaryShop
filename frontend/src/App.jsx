import { useCallback, useEffect, useRef, useState } from 'react';
import { api, setUnauthorizedHandler } from './api';
import BrandLogo from './components/BrandLogo';
import CustomersView from './components/CustomersView';
import DashboardView from './components/DashboardView';
import GirviView from './features/girvi/GirviView';
import PendingInterestView from './features/girvi/PendingInterestView';
import HomeView from './components/HomeView';
import LoginView from './components/LoginView';
import PhotosView from './components/PhotosView';
import ProfileView from './components/ProfileView';
import RatesView from './components/RatesView';
import './App.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', subtitle: 'Total customers, search, manage, and send Pavti PDFs' },
  { id: 'customers', label: 'Add Customer', shortLabel: 'Add', subtitle: 'Add a new customer entry and create a Pavti' },
  { id: 'girvi', label: 'Girvi / तारण', shortLabel: 'Girvi', subtitle: 'Manage pledged ornaments, monthly interest, payments, and release receipts' },
  { id: 'pending-interest', label: 'Pending Interest', shortLabel: 'Interest', subtitle: '1st-of-month pending interest: add to amount, mark paid, or send WhatsApp reminder' },
  { id: 'rates', label: 'Gold & Silver Rates', shortLabel: 'Rates', subtitle: 'Set today’s showroom Gold & Silver rates' },
  { id: 'photos', label: 'Jewellery Photos', shortLabel: 'Photos', subtitle: 'Upload and manage jewellery photos (max 35)' },
  { id: 'profile', label: 'Profile & Settings', shortLabel: 'Profile', subtitle: 'Manage your admin account, password, and shop details' },
];

function NavIcon({ id }) {
  if (id === 'dashboard') {
    return (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 10v10h14V10" />
      </svg>
    );
  }
  if (id === 'customers') {
    return (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
        <path d="M19 4v4M17 6h4" />
      </svg>
    );
  }
  if (id === 'girvi') {
    return (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10Z" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        <circle cx="12" cy="15" r="1.4" />
      </svg>
    );
  }
  if (id === 'pending-interest') {
    return (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    );
  }
  if (id === 'rates') {
    return (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M9.5 9.5h5M9.5 12h4.2M11 9.5c1.5 0 2.5.8 2.5 2s-1 2-2.5 2l2.8 3.5" />
      </svg>
    );
  }
  if (id === 'photos') {
    return (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="m21 16-5-5-6 6-3-3-4 4" />
      </svg>
    );
  }
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

function isAdminPath() {
  return window.location.pathname.startsWith('/admin');
}

export default function App() {
  const sessionEpochRef = useRef(0);
  const [route, setRoute] = useState(() => (isAdminPath() ? 'admin' : 'home'));
  const [authChecking, setAuthChecking] = useState(true);
  const [authNetworkError, setAuthNetworkError] = useState('');
  const [currentUser, setCurrentUser] = useState(null);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [addedCustomers, setAddedCustomers] = useState([]);
  const [backendOnline, setBackendOnline] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState(null);

  const navigate = useCallback((target) => {
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(isAdminPath() ? 'admin' : 'home');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 4000);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCurrentUser(null);
      setAddedCustomers([]);
      setEditingCustomer(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const verifySession = useCallback(() => {
    const epoch = ++sessionEpochRef.current;
    setAuthChecking(true);
    setAuthNetworkError('');
    return api
      .me()
      .then((user) => {
        if (epoch !== sessionEpochRef.current) return;
        setCurrentUser(user);
        setBackendOnline(true);
        setAuthNetworkError('');
      })
      .catch((err) => {
        if (epoch !== sessionEpochRef.current) return;
        if (err.isNetworkError && api.hasStoredToken()) {
          // Keep stored token intact if backend (e.g. Render) is waking up
          setBackendOnline(false);
          setAuthNetworkError(err.message);
        } else {
          setCurrentUser(null);
          if (err.isNetworkError) setBackendOnline(false);
        }
      })
      .finally(() => {
        if (epoch === sessionEpochRef.current) setAuthChecking(false);
      });
  }, []);

  useEffect(() => {
    const timer = setTimeout(verifySession, 0);
    return () => clearTimeout(timer);
  }, [verifySession]);

  const handleAuthenticated = useCallback(
    (auth) => {
      // Cancel any older in-flight verifySession() response so it can never log us back out
      sessionEpochRef.current += 1;
      setAuthChecking(false);
      setAuthNetworkError('');
      setCurrentUser({
        username: auth.username,
        fullName: auth.fullName,
        role: auth.role,
      });
      setBackendOnline(true);
      setActiveTab('dashboard');
      setRefreshKey((k) => k + 1);
      navigate('admin');
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    sessionEpochRef.current += 1;
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    setCurrentUser(null);
    setAuthNetworkError('');
    setAddedCustomers([]);
    setEditingCustomer(null);
    setActiveTab('dashboard');
    setMobileMenuOpen(false);
    navigate('home');
  }, [navigate]);

  const handleDataChanged = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const handleEditCustomer = useCallback((customer) => {
    setEditingCustomer(customer);
    setActiveTab('customers');
  }, []);

  const handleCustomerSaved = useCallback((saved, wasEdit) => {
    setAddedCustomers((prev) => {
      if (wasEdit) {
        return prev.map((c) => (c.id === saved.id ? saved : c));
      }
      return [saved, ...prev.filter((c) => c.id !== saved.id)];
    });
    setRefreshKey((k) => k + 1);
  }, []);

  const handleCustomerDeleted = useCallback((ids) => {
    const idSet = new Set(Array.isArray(ids) ? ids : [ids]);
    setAddedCustomers((prev) => prev.filter((c) => !idSet.has(c.id)));
  }, []);

  const isAdmin = currentUser?.role === 'ADMIN';

  // Public customer home page at "/"
  if (route === 'home') {
    return (
      <HomeView
        isAdminLoggedIn={isAdmin}
        onOpenLogin={() => navigate('admin')}
      />
    );
  }

  // Admin route "/admin"
  if (authChecking) {
    return (
      <div className="auth-page">
        <div className="state-card">Verifying session...</div>
      </div>
    );
  }

  if (!isAdmin && authNetworkError) {
    return (
      <div className="auth-page">
        <div className="state-card" style={{ maxWidth: 420 }}>
          <p style={{ margin: '0 0 12px' }}>
            Server is waking up. Your saved login token is still safe.
          </p>
          <p className="muted" style={{ margin: '0 0 16px', fontSize: '0.84rem' }}>
            {authNetworkError}
          </p>
          <button type="button" className="btn btn-gold btn-sm" onClick={verifySession}>
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <LoginView
        onAuthenticated={handleAuthenticated}
        onBackHome={() => navigate('home')}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const statusLabel =
    backendOnline === true
      ? 'Connected'
      : backendOnline === false
      ? 'Offline'
      : 'Connecting...';

  const statusClass =
    backendOnline === true
      ? 'status-online'
      : backendOnline === false
      ? 'status-offline'
      : 'status-pending';

  return (
    <div className="app-shell">
      <div className="mobile-admin-bar">
        <button
          type="button"
          className="mobile-brand brand-home-btn"
          title="Go to website home page"
          onClick={() => {
            setMobileMenuOpen(false);
            navigate('home');
          }}
        >
          <BrandLogo className="brand-mark brand-mark-sm" />
          <div>
            <div className="brand-name">MJ Jewellers</div>
            <div className="brand-sub">Admin Console</div>
          </div>
        </button>
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <span className={`hamburger-icon ${mobileMenuOpen ? 'is-open' : ''}`}>
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>

      {mobileMenuOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? 'is-open' : ''}`}>
        <div className="brand">
          <button
            type="button"
            className="brand-home-btn"
            title="Go to website home page"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate('home');
            }}
          >
            <BrandLogo className="brand-mark" />
            <div>
              <div className="brand-name">MJ Jewellers</div>
              <div className="brand-sub">Admin Console</div>
            </div>
          </button>
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
          >
            ×
          </button>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-link ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => {
                if (item.id === 'customers' && activeTab !== 'customers') {
                  setEditingCustomer(null);
                }
                setActiveTab(item.id);
                setMobileMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="sidebar-user-name">{currentUser.fullName || currentUser.username}</span>
            <span className="role-chip role-admin">{currentUser.role}</span>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm logout-btn"
            onClick={handleLogout}
          >
            Sign Out
          </button>
          <div className={`api-status ${statusClass}`}>
            <span className="status-dot" />
            <span>{statusLabel}</span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div>
            <h1>{currentNav.label}</h1>
            <p className="muted">{currentNav.subtitle}</p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setRefreshKey((k) => k + 1)}
          >
            Refresh
          </button>
        </header>

        <main className="content">
          {activeTab === 'dashboard' && (
            <DashboardView
              onNavigate={(tab) => {
                if (tab === 'customers') setEditingCustomer(null);
                setActiveTab(tab);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onEditCustomer={handleEditCustomer}
              onCustomerDeleted={handleCustomerDeleted}
              onConnectionChange={setBackendOnline}
              refreshKey={refreshKey}
              notify={notify}
            />
          )}
          {activeTab === 'customers' && (
            <CustomersView
              editingCustomer={editingCustomer}
              onClearEditing={() => setEditingCustomer(null)}
              addedCustomers={addedCustomers}
              onCustomerSaved={handleCustomerSaved}
              onCustomerDeleted={handleCustomerDeleted}
              onDataChanged={handleDataChanged}
              onConnectionChange={setBackendOnline}
              notify={notify}
            />
          )}
          {activeTab === 'girvi' && (
            <GirviView
              onConnectionChange={setBackendOnline}
              refreshKey={refreshKey}
              notify={notify}
            />
          )}
          {activeTab === 'pending-interest' && (
            <PendingInterestView
              onConnectionChange={setBackendOnline}
              refreshKey={refreshKey}
              notify={notify}
            />
          )}
          {activeTab === 'rates' && (
            <RatesView
              onConnectionChange={setBackendOnline}
              notify={notify}
              refreshKey={refreshKey}
            />
          )}
          {activeTab === 'photos' && (
            <PhotosView
              onConnectionChange={setBackendOnline}
              notify={notify}
              refreshKey={refreshKey}
            />
          )}
          {activeTab === 'profile' && (
            <ProfileView
              currentUser={currentUser}
              onProfileUpdated={(updated) => setCurrentUser(updated)}
              onConnectionChange={setBackendOnline}
              notify={notify}
            />
          )}
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Admin bottom navigation">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-bottom-link ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => {
              if (item.id === 'customers' && activeTab !== 'customers') {
                setEditingCustomer(null);
              }
              setActiveTab(item.id);
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <NavIcon id={item.id} />
            <span>{item.shortLabel}</span>
          </button>
        ))}
      </nav>

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
