// ============================================================
// AdminLayout — sidebar nav + content area for tenant admins
// ============================================================

import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './AdminLayout.css';

export function AdminLayout() {
  const { user, tenant, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'manager' || isAdmin;

  return (
    <div className="admin-layout">
      {/* ── Sidebar ── */}
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <span className="brand-icon">📡</span>
          <div>
            <div className="brand-name">ASIS Connect</div>
            <div className="brand-tenant">{tenant?.name}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/admin" end className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
            <span className="nav-icon">📊</span> Dashboard
          </NavLink>

          <NavLink to="/admin/leads" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
            <span className="nav-icon">👥</span> Leads
          </NavLink>

          {isManager && (
            <NavLink to="/admin/users" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <span className="nav-icon">🧑‍💼</span> Users
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/admin/campaigns" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <span className="nav-icon">📋</span> Campaigns
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/admin/queues" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <span className="nav-icon">📥</span> Queues
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/admin/ivr" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <span className="nav-icon">☎️</span> IVR Menus
            </NavLink>
          )}

          <div className="nav-divider" />

          <NavLink to="/dialer" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
            <span className="nav-icon">📞</span> Dialer
          </NavLink>
        </nav>

        {/* User footer */}
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="user-avatar">{user?.full_name?.charAt(0)?.toUpperCase() || '?'}</div>
            <div className="user-info">
              <span className="user-name">{user?.full_name}</span>
              <span className="user-role">{user?.role}</span>
            </div>
          </div>
          <button className="sidebar-logout" onClick={handleLogout} title="Sign out">
            ⏻
          </button>
        </div>
      </aside>

      {/* ── Content ── */}
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
}
