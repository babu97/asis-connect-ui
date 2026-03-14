// ============================================================
// UserManagement — create, list, edit, delete tenant users
// ============================================================

import { useEffect, useState, type FormEvent } from 'react';
import { tenantApi } from '../../services/tenantApiService';
import type { TenantUser } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface UserFormData {
  email: string;
  password: string;
  full_name: string;
  role: string;
  vicidial_user: string;
  phone_extension: string;
}

const emptyForm: UserFormData = {
  email: '',
  password: '',
  full_name: '',
  role: 'agent',
  vicidial_user: '',
  phone_extension: '',
};

export function UserManagement() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';

  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<TenantUser | null>(null);
  const [form, setForm] = useState<UserFormData>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [filterRole, setFilterRole] = useState('');

  const loadUsers = async () => {
    setLoading(true);
    const res = await tenantApi.listUsers(filterRole || undefined);
    if (res.success && res.data) setUsers(res.data.users);
    setLoading(false);
  };

  useEffect(() => {
    loadUsers();
  }, [filterRole]);

  const openCreate = () => {
    setEditingUser(null);
    setForm(emptyForm);
    setError(null);
    setShowModal(true);
  };

  const openEdit = (u: TenantUser) => {
    setEditingUser(u);
    setForm({
      email: u.email,
      password: '',
      full_name: u.full_name,
      role: u.role,
      vicidial_user: u.vicidial_user ?? '',
      phone_extension: u.phone_extension ?? '',
    });
    setError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    let res;
    if (editingUser) {
      const payload: Record<string, string> = {};
      if (form.full_name !== editingUser.full_name) payload.full_name = form.full_name;
      if (form.email !== editingUser.email) payload.email = form.email;
      if (form.role !== editingUser.role) payload.role = form.role;
      if (form.vicidial_user !== (editingUser.vicidial_user ?? ''))
        payload.vicidial_user = form.vicidial_user;
      if (form.phone_extension !== (editingUser.phone_extension ?? ''))
        payload.phone_extension = form.phone_extension;
      if (form.password) payload.password = form.password;
      res = await tenantApi.updateUser(editingUser.id, payload);
    } else {
      if (!form.password) {
        setError('Password is required for new users');
        setSaving(false);
        return;
      }
      res = await tenantApi.createUser({
        email: form.email,
        password: form.password,
        full_name: form.full_name,
        role: form.role,
        vicidial_user: form.vicidial_user || undefined,
        phone_extension: form.phone_extension || undefined,
      });
    }

    setSaving(false);
    if (!res.success) {
      setError(res.error ?? 'Failed');
      return;
    }
    setShowModal(false);
    loadUsers();
  };

  const handleDelete = async (u: TenantUser) => {
    if (!confirm(`Delete user "${u.full_name}"? This cannot be undone.`)) return;
    const res = await tenantApi.deleteUser(u.id);
    if (res.success) loadUsers();
  };

  const handleToggleStatus = async (u: TenantUser) => {
    const newStatus = u.status === 'active' ? 'disabled' : 'active';
    await tenantApi.updateUser(u.id, { status: newStatus });
    loadUsers();
  };

  return (
    <div>
      <div className="page-header">
        <h2>Users</h2>
        <div className="page-header-actions">
          <select
            className="search-bar"
            style={{ width: 140 }}
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
          >
            <option value="">All roles</option>
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="agent">Agent</option>
          </select>
          {isAdmin && (
            <button className="btn btn-primary" onClick={openCreate}>
              + New User
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="empty-state"><p>Loading…</p></div>
      ) : users.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🧑‍💼</div>
          <p>No users found</p>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>ViciDial User</th>
              <th>Extension</th>
              <th>Status</th>
              <th>Last Login</th>
              {isAdmin && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td style={{ color: '#6c7086' }}>{u.email}</td>
                <td>
                  <span className={`badge badge-${u.role}`}>{u.role}</span>
                </td>
                <td>{u.vicidial_user ?? '—'}</td>
                <td>{u.phone_extension ?? '—'}</td>
                <td>
                  <span className={`badge badge-${u.status}`}>{u.status}</span>
                </td>
                <td style={{ color: '#585b70', fontSize: '0.8rem' }}>
                  {u.last_login
                    ? new Date(u.last_login).toLocaleDateString()
                    : 'Never'}
                </td>
                {isAdmin && (
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(u)}>
                        Edit
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleToggleStatus(u)}
                      >
                        {u.status === 'active' ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(u)}
                      >
                        Del
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* ── Create / Edit Modal ── */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{editingUser ? 'Edit User' : 'New User'}</h3>
            <form className="modal-form" onSubmit={handleSubmit}>
              <label>
                <span>Full Name</span>
                <input
                  value={form.full_name}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                  required
                  autoFocus
                />
              </label>
              <label>
                <span>Email</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  required
                />
              </label>
              <label>
                <span>{editingUser ? 'New Password (leave blank to keep)' : 'Password'}</span>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  required={!editingUser}
                />
              </label>
              <label>
                <span>Role</span>
                <select
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                >
                  <option value="agent">Agent</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              <label>
                <span>ViciDial User ID</span>
                <input
                  value={form.vicidial_user}
                  onChange={(e) => setForm((f) => ({ ...f, vicidial_user: e.target.value }))}
                  placeholder="e.g. 8080"
                />
              </label>
              <label>
                <span>Phone Extension</span>
                <input
                  value={form.phone_extension}
                  onChange={(e) => setForm((f) => ({ ...f, phone_extension: e.target.value }))}
                  placeholder="e.g. 8001"
                />
              </label>

              {error && <p style={{ color: '#f38ba8', fontSize: '0.85rem' }}>{error}</p>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingUser ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
