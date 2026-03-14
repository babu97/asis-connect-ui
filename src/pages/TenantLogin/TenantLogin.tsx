// ============================================================
// TenantLogin — login page for tenant users (admin/agent)
// ============================================================

import { useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import './TenantLogin.css';

export function TenantLogin() {
  const { login, loading } = useAuth();

  const [tenantSlug, setTenantSlug] = useState(() => {
    // Auto-detect from subdomain (acme.asisconnect.net → "acme")
    const host = window.location.hostname;
    const parts = host.split('.');
    if (parts.length >= 3 && parts[0] !== 'www') return parts[0];
    return '';
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const err = await login(tenantSlug, email, password);
    if (err) setError(err);
  };

  return (
    <div className="tenant-login">
      <div className="tenant-login-card">
        <div className="tenant-login-header">
          <h1>ASIS Connect</h1>
          <p>Sign in to your workspace</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label>
            <span>Workspace</span>
            <input
              type="text"
              value={tenantSlug}
              onChange={(e) => setTenantSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ''))}
              placeholder="your-company"
              required
              autoFocus={!tenantSlug}
            />
            <small className="slug-hint">{tenantSlug || 'company'}.asisconnect.net</small>
          </label>

          <label>
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
              autoFocus={!!tenantSlug}
            />
          </label>

          <label>
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          <button type="submit" disabled={loading || !tenantSlug || !email || !password}>
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        {error && <p className="tenant-login-error">{error}</p>}
      </div>
    </div>
  );
}
