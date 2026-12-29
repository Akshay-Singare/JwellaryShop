import { useState } from 'react';
import { api } from '../api';
import BrandLogo from './BrandLogo';

export default function LoginView({ onAuthenticated, onBackHome }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const auth = await api.login({
        username: username.trim(),
        password,
      });
      onAuthenticated(auth);
    } catch (err) {
      setError(err.message);
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-top-accent" />
        <div className="auth-header">
          <BrandLogo className="mj-emblem" />
          <div>
            <h1>MJ JEWELLERS</h1>
            <p>Admin Sign In</p>
          </div>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {error && <div className="error-banner">{error}</div>}

          <div className="field">
            <label htmlFor="auth-username">Admin Username</label>
            <input
              id="auth-username"
              className="input"
              placeholder="Enter admin username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            {fieldErrors.username && <span className="field-error">{fieldErrors.username}</span>}
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder="Enter password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
          </div>

          <button type="submit" className="btn btn-gold auth-submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>

          <p className="auth-hint">Authorized Admin access only.</p>

          {onBackHome && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onBackHome}>
              ← Back to Website
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
