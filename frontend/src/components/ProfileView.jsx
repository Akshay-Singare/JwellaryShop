import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { emptyToNull, formatDateTime } from '../utils/format';

export default function ProfileView({ currentUser, onProfileUpdated, onConnectionChange, notify }) {
  // Personal profile & password form
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [username, setUsername] = useState(currentUser?.username || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  // Shop settings form (stored in MySQL)
  const [shop, setShop] = useState({
    shopName: 'MJ JEWELLERS',
    tagline: 'Fine Gold · Silver',
    phone: '7888255432, 8830473483',
    address: 'Apna Corner, Near Hanuman Mandir, Khandoba Bazar, Parbhani - 431401',
    email: '',
    gstin: '',
  });
  const [shopUpdatedAt, setShopUpdatedAt] = useState(null);
  const [shopLoading, setShopLoading] = useState(true);
  const [shopErrors, setShopErrors] = useState({});
  const [savingShop, setSavingShop] = useState(false);

  const loadShopSettings = useCallback(async () => {
    setShopLoading(true);
    try {
      const res = await api.getSettings();
      if (res) {
        setShop({
          shopName: res.shopName || '',
          tagline: res.tagline || '',
          phone: res.phone || '',
          address: res.address || '',
          email: res.email || '',
          gstin: res.gstin || '',
        });
        setShopUpdatedAt(res.updatedAt || null);
      }
      onConnectionChange?.(true);
    } catch (err) {
      if (err.isNetworkError) onConnectionChange?.(false);
      notify(err.message, 'error');
    } finally {
      setShopLoading(false);
    }
  }, [onConnectionChange, notify]);

  useEffect(() => {
    const timer = setTimeout(loadShopSettings, 0);
    return () => clearTimeout(timer);
  }, [loadShopSettings]);

  async function handleProfileSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!fullName.trim()) errors.fullName = 'Full name is required.';
    if (!username.trim() || username.trim().length < 3) {
      errors.username = 'Username must be at least 3 characters.';
    }
    if (newPassword) {
      if (!currentPassword) {
        errors.currentPassword = 'Enter your current password to change it.';
      }
      if (newPassword.length < 6) {
        errors.newPassword = 'New password must be at least 6 characters.';
      }
      if (newPassword !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      return;
    }

    setSavingProfile(true);
    setProfileErrors({});
    try {
      const updated = await api.updateProfile({
        fullName: fullName.trim(),
        username: username.trim(),
        currentPassword: currentPassword || null,
        newPassword: newPassword || null,
      });
      onProfileUpdated?.({
        username: updated.username,
        fullName: updated.fullName,
        role: updated.role,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify(
        newPassword
          ? 'Profile and password updated successfully.'
          : 'Personal profile updated successfully.',
        'success'
      );
    } catch (err) {
      if (err.fieldErrors) setProfileErrors(err.fieldErrors);
      notify(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleShopSubmit(e) {
    e.preventDefault();
    if (!shop.shopName.trim()) {
      setShopErrors({ shopName: 'Shop name is required.' });
      return;
    }

    setSavingShop(true);
    setShopErrors({});
    try {
      const saved = await api.updateSettings({
        shopName: shop.shopName.trim(),
        tagline: emptyToNull(shop.tagline),
        phone: emptyToNull(shop.phone),
        address: emptyToNull(shop.address),
        email: emptyToNull(shop.email),
        gstin: emptyToNull(shop.gstin),
      });
      setShop({
        shopName: saved.shopName || '',
        tagline: saved.tagline || '',
        phone: saved.phone || '',
        address: saved.address || '',
        email: saved.email || '',
        gstin: saved.gstin || '',
      });
      setShopUpdatedAt(saved.updatedAt || null);
      notify('Shop details saved. All future Pavtis will use these details.', 'success');
    } catch (err) {
      if (err.fieldErrors) setShopErrors(err.fieldErrors);
      notify(err.message, 'error');
    } finally {
      setSavingShop(false);
    }
  }

  return (
    <div className="view-stack">
      {/* Personal Admin Profile & Password */}
      <section className="panel form-panel">
        <div className="panel-header">
          <div>
            <h2>Personal Profile &amp; Security</h2>
            <p className="muted">Update your admin name, username, or login password</p>
          </div>
          <span className="role-chip role-admin">{currentUser?.role || 'ADMIN'}</span>
        </div>

        <form className="form-grid" onSubmit={handleProfileSubmit}>
          <div className="field">
            <label htmlFor="prof-fullname">Full Name *</label>
            <input
              id="prof-fullname"
              className="input"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (profileErrors.fullName) setProfileErrors({ ...profileErrors, fullName: '' });
              }}
              required
            />
            {profileErrors.fullName && <span className="field-error">{profileErrors.fullName}</span>}
          </div>

          <div className="field">
            <label htmlFor="prof-username">Admin Username *</label>
            <input
              id="prof-username"
              className="input"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (profileErrors.username) setProfileErrors({ ...profileErrors, username: '' });
              }}
              required
            />
            {profileErrors.username && <span className="field-error">{profileErrors.username}</span>}
          </div>

          <div className="field field-full">
            <div className="form-section-divider" style={{ marginTop: 4, marginBottom: 4 }}>
              <span>Change Password (Optional)</span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="prof-cur-pass">Current Password</label>
            <input
              id="prof-cur-pass"
              type="password"
              className="input"
              autoComplete="current-password"
              placeholder="Required only to change password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (profileErrors.currentPassword) {
                  setProfileErrors({ ...profileErrors, currentPassword: '' });
                }
              }}
            />
            {profileErrors.currentPassword && (
              <span className="field-error">{profileErrors.currentPassword}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="prof-new-pass">New Password</label>
            <input
              id="prof-new-pass"
              type="password"
              className="input"
              autoComplete="new-password"
              placeholder="Minimum 6 characters"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (profileErrors.newPassword) {
                  setProfileErrors({ ...profileErrors, newPassword: '' });
                }
              }}
            />
            {profileErrors.newPassword && (
              <span className="field-error">{profileErrors.newPassword}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="prof-confirm-pass">Confirm New Password</label>
            <input
              id="prof-confirm-pass"
              type="password"
              className="input"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (profileErrors.confirmPassword) {
                  setProfileErrors({ ...profileErrors, confirmPassword: '' });
                }
              }}
            />
            {profileErrors.confirmPassword && (
              <span className="field-error">{profileErrors.confirmPassword}</span>
            )}
          </div>

          <div className="field-full form-actions">
            <button type="submit" className="btn btn-gold" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Personal Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Shop Details (saved in MySQL, used automatically in reports & WhatsApp) */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Shop Details</h2>
            <p className="muted">
              Saved in the database and used automatically on all customer Pavtis &amp; WhatsApp messages
              {shopUpdatedAt ? ` · Last updated ${formatDateTime(shopUpdatedAt)}` : ''}
            </p>
          </div>
        </div>

        {shopLoading ? (
          <div className="state-card">Loading shop details...</div>
        ) : (
          <form className="form-grid" onSubmit={handleShopSubmit}>
            <div className="field">
              <label htmlFor="set-shop-name">Shop Name *</label>
              <input
                id="set-shop-name"
                className="input"
                value={shop.shopName}
                onChange={(e) => {
                  setShop({ ...shop, shopName: e.target.value });
                  if (shopErrors.shopName) setShopErrors({ ...shopErrors, shopName: '' });
                }}
                required
              />
              {shopErrors.shopName && <span className="field-error">{shopErrors.shopName}</span>}
            </div>

            <div className="field">
              <label htmlFor="set-shop-phone">Shop Phone No.(s)</label>
              <input
                id="set-shop-phone"
                className="input"
                placeholder="e.g. 7888255432, 8830473483"
                value={shop.phone}
                onChange={(e) => setShop({ ...shop, phone: e.target.value })}
              />
              {shopErrors.phone && <span className="field-error">{shopErrors.phone}</span>}
            </div>

            <div className="field field-full">
              <label htmlFor="set-shop-tagline">Tagline</label>
              <input
                id="set-shop-tagline"
                className="input"
                value={shop.tagline}
                onChange={(e) => setShop({ ...shop, tagline: e.target.value })}
              />
            </div>

            <div className="field field-full">
              <label htmlFor="set-shop-address">Shop Address / Location</label>
              <textarea
                id="set-shop-address"
                rows="2"
                className="input"
                value={shop.address}
                onChange={(e) => setShop({ ...shop, address: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="set-shop-email">Email / Website</label>
              <input
                id="set-shop-email"
                className="input"
                placeholder="Optional"
                value={shop.email}
                onChange={(e) => setShop({ ...shop, email: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="set-shop-gstin">GSTIN / Reg. No.</label>
              <input
                id="set-shop-gstin"
                className="input"
                placeholder="Optional"
                value={shop.gstin}
                onChange={(e) => setShop({ ...shop, gstin: e.target.value })}
              />
            </div>

            <div className="field-full form-actions">
              <button type="submit" className="btn btn-gold" disabled={savingShop}>
                {savingShop ? 'Saving...' : 'Save Shop Details'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
