// ============================================================
// LeadManagement — list, search, create, edit, import leads
// ============================================================

import { useEffect, useState, useRef, type FormEvent } from 'react';
import { tenantApi } from '../../services/tenantApiService';
import type { Lead, TenantUser } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface LeadFormData {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  alt_phone: string;
  company: string;
  title: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  source: string;
  status: string;
  assigned_to: string; // stringified user id or ''
}

const emptyForm: LeadFormData = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  alt_phone: '',
  company: '',
  title: '',
  address: '',
  city: '',
  state: '',
  postal_code: '',
  country: '',
  source: '',
  status: 'new',
  assigned_to: '',
};

const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'unqualified', 'converted', 'lost'];

export function LeadManagement() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'manager' || isAdmin;

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [perPage] = useState(25);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [form, setForm] = useState<LeadFormData>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // CSV Import
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importSource, setImportSource] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Users for assignment dropdown
  const [users, setUsers] = useState<TenantUser[]>([]);

  const loadLeads = async (p = page) => {
    setLoading(true);
    const res = await tenantApi.listLeads({
      page: p,
      per_page: perPage,
      status: filterStatus || undefined,
      search: search || undefined,
    });
    if (res.success && res.data) {
      setLeads(res.data.leads);
      setTotal(res.data.total);
      setPages(res.data.pages);
      setPage(res.data.page);
    }
    setLoading(false);
  };

  // Load users once
  useEffect(() => {
    tenantApi.listUsers().then((res) => {
      if (res.success && res.data) setUsers(res.data.users);
    });
  }, []);

  useEffect(() => {
    loadLeads(1);
  }, [filterStatus]);

  // Debounced search
  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => loadLeads(1), 400);
    return () => clearTimeout(searchTimer.current);
  }, [search]);

  const openCreate = () => {
    setEditingLead(null);
    setForm(emptyForm);
    setError(null);
    setShowModal(true);
  };

  const openEdit = (lead: Lead) => {
    setEditingLead(lead);
    setForm({
      first_name: lead.first_name ?? '',
      last_name: lead.last_name ?? '',
      email: lead.email ?? '',
      phone: lead.phone,
      alt_phone: lead.alt_phone ?? '',
      company: lead.company ?? '',
      title: lead.title ?? '',
      address: lead.address ?? '',
      city: lead.city ?? '',
      state: lead.state ?? '',
      postal_code: lead.postal_code ?? '',
      country: lead.country ?? '',
      source: lead.source ?? '',
      status: lead.status,
      assigned_to: lead.assigned_to != null ? String(lead.assigned_to) : '',
    });
    setError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload: Partial<Lead> = {
      first_name: form.first_name || undefined,
      last_name: form.last_name || undefined,
      email: form.email || undefined,
      phone: form.phone,
      alt_phone: form.alt_phone || undefined,
      company: form.company || undefined,
      title: form.title || undefined,
      address: form.address || undefined,
      city: form.city || undefined,
      state: form.state || undefined,
      postal_code: form.postal_code || undefined,
      country: form.country || undefined,
      source: form.source || undefined,
      status: form.status,
      assigned_to: form.assigned_to ? Number(form.assigned_to) : undefined,
    };

    const res = editingLead
      ? await tenantApi.updateLead(editingLead.id, payload)
      : await tenantApi.createLead(payload);

    setSaving(false);
    if (!res.success) {
      setError(res.error ?? 'Failed');
      return;
    }
    setShowModal(false);
    loadLeads();
  };

  const handleDelete = async (lead: Lead) => {
    const name = [lead.first_name, lead.last_name].filter(Boolean).join(' ') || lead.phone;
    if (!confirm(`Delete lead "${name}"? This cannot be undone.`)) return;
    const res = await tenantApi.deleteLead(lead.id);
    if (res.success) loadLeads();
  };

  const handleImport = async () => {
    if (!importFile) return;
    setImporting(true);
    setImportResult(null);
    const res = await tenantApi.importLeadsCsv(importFile, importSource || undefined);
    setImporting(false);
    if (res.success) {
      const d = res.data as any;
      setImportResult(`Imported ${d?.imported ?? '?'} leads${d?.skipped ? `, ${d.skipped} skipped` : ''}`);
      loadLeads();
    } else {
      setImportResult(`Error: ${res.error}`);
    }
  };

  const getUserName = (id?: number) => {
    if (!id) return '—';
    const u = users.find((u) => u.id === id);
    return u ? u.full_name : `#${id}`;
  };

  return (
    <div>
      <div className="page-header">
        <h2>Leads {total > 0 && <small style={{ color: '#6c7086', fontWeight: 400 }}>({total})</small>}</h2>
        <div className="page-header-actions">
          <input
            className="search-bar"
            placeholder="Search name, phone, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220 }}
          />
          <select
            className="search-bar"
            style={{ width: 140 }}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {isManager && (
            <button className="btn btn-ghost" onClick={() => setShowImport(true)}>
              📤 Import CSV
            </button>
          )}
          <button className="btn btn-primary" onClick={openCreate}>
            + New Lead
          </button>
        </div>
      </div>

      {loading ? (
        <div className="empty-state"><p>Loading…</p></div>
      ) : leads.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">👥</div>
          <p>No leads found</p>
          {search && <p style={{ fontSize: '0.85rem', color: '#6c7086' }}>Try a different search</p>}
        </div>
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Company</th>
                <th>Source</th>
                <th>Status</th>
                <th>Assigned To</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td style={{ fontWeight: 500 }}>
                    {[lead.first_name, lead.last_name].filter(Boolean).join(' ') || '—'}
                  </td>
                  <td>{lead.phone}</td>
                  <td style={{ color: '#6c7086' }}>{lead.email ?? '—'}</td>
                  <td>{lead.company ?? '—'}</td>
                  <td>{lead.source ?? '—'}</td>
                  <td>
                    <span className={`badge badge-${lead.status}`}>{lead.status}</span>
                  </td>
                  <td>{getUserName(lead.assigned_to)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(lead)}>
                        Edit
                      </button>
                      {isManager && (
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(lead)}>
                          Del
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          {pages > 1 && (
            <div className="pagination">
              <button
                className="btn btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => loadLeads(page - 1)}
              >
                ← Prev
              </button>
              <span style={{ color: '#cdd6f4', fontSize: '0.85rem' }}>
                Page {page} of {pages}
              </span>
              <button
                className="btn btn-ghost btn-sm"
                disabled={page >= pages}
                onClick={() => loadLeads(page + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {/* ── Create / Edit Modal ── */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 580 }}>
            <h3>{editingLead ? 'Edit Lead' : 'New Lead'}</h3>
            <form className="modal-form" onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <label>
                  <span>First Name</span>
                  <input
                    value={form.first_name}
                    onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
                    autoFocus
                  />
                </label>
                <label>
                  <span>Last Name</span>
                  <input
                    value={form.last_name}
                    onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Phone *</span>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    required
                  />
                </label>
                <label>
                  <span>Alt Phone</span>
                  <input
                    value={form.alt_phone}
                    onChange={(e) => setForm((f) => ({ ...f, alt_phone: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Email</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Company</span>
                  <input
                    value={form.company}
                    onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Job Title</span>
                  <input
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Source</span>
                  <input
                    value={form.source}
                    onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                    placeholder="e.g. website, referral"
                  />
                </label>
                <label>
                  <span>Address</span>
                  <input
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  />
                </label>
                <label>
                  <span>City</span>
                  <input
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                  />
                </label>
                <label>
                  <span>State</span>
                  <input
                    value={form.state}
                    onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Postal Code</span>
                  <input
                    value={form.postal_code}
                    onChange={(e) => setForm((f) => ({ ...f, postal_code: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Country</span>
                  <input
                    value={form.country}
                    onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.75rem' }}>
                <label>
                  <span>Status</span>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Assign To</span>
                  <select
                    value={form.assigned_to}
                    onChange={(e) => setForm((f) => ({ ...f, assigned_to: e.target.value }))}
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={String(u.id)}>{u.full_name}</option>
                    ))}
                  </select>
                </label>
              </div>

              {error && <div className="modal-error">{error}</div>}

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingLead ? 'Save Changes' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CSV Import Modal ── */}
      {showImport && (
        <div className="modal-backdrop" onClick={() => { setShowImport(false); setImportResult(null); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Import Leads from CSV</h3>
            <div className="modal-form">
              <label>
                <span>CSV File</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <label>
                <span>Source tag (optional)</span>
                <input
                  value={importSource}
                  onChange={(e) => setImportSource(e.target.value)}
                  placeholder="e.g. trade-show-2024"
                />
              </label>

              {importResult && (
                <div style={{ padding: '0.5rem 0.75rem', borderRadius: 6, background: importResult.startsWith('Error') ? '#45243824' : '#1e4d2b44', color: importResult.startsWith('Error') ? '#f38ba8' : '#a6e3a1', fontSize: '0.85rem' }}>
                  {importResult}
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => { setShowImport(false); setImportResult(null); }}>
                  Close
                </button>
                <button
                  className="btn btn-primary"
                  disabled={!importFile || importing}
                  onClick={handleImport}
                >
                  {importing ? 'Importing…' : 'Upload & Import'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LeadManagement;
