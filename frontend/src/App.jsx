import { useCallback, useEffect, useState } from 'react';
import { api, setUnauthorizedHandler } from './api';
import CustomersView from './components/CustomersView';
import DashboardView from './components/DashboardView';
import HomeView from './components/HomeView';
import LoginView from './components/LoginView';
import PhotosView from './components/PhotosView';
import ProfileView from './components/ProfileView';
import './App.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', subtitle: 'Total customers, search, manage, and send Pavti PDFs' },
  { id: 'customers', label: 'Add Customer', subtitle: 'Add a new customer entry and create a Pavti' },
  { id: 'photos', label: 'Jewellery Photos', subtitle: 'Upload and manage jewellery photos (max 35)' },
  { id: 'profile', label: 'Profile & Settings', subtitle: 'Manage your admin account, password, and shop details' },
];

function isAdminPath() {
  return window.location.pathname.startsWith('/admin');
}

export default function App() {
  const [route, setRoute] = useState(() => (isAdminPath() ? 'admin' : 'home'));
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  const [activeTab, setActiveTab] = useState('dashboard');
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

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((user) => {
        if (!active) return;
        setCurrentUser(user);
        setBackendOnline(true);
      })
      .catch((err) => {
        if (!active) return;
        setCurrentUser(null);
        if (err.isNetworkError) setBackendOnline(false);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = useCallback(
    (auth) => {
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
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    setCurrentUser(null);
    setAddedCustomers([]);
    setEditingCustomer(null);
    setActiveTab('dashboard');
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
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">MJ</div>
          <div>
            <div className="brand-name">MJ Jewellers</div>
            <div className="brand-sub">Admin Console</div>
          </div>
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
              }}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            className="nav-link"
            onClick={() => navigate('home')}
          >
            View Website
          </button>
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

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
