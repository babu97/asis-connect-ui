// ============================================================
// IVRMenus — manage IVR menus and DTMF routing options
// ============================================================

import { useEffect, useState, type FormEvent } from 'react';
import { tenantApi } from '../../services/tenantApiService';

interface IVROption {
  id: number;
  digit: string;
  dest_type: string;
  dest_value: string;
  label: string;
}

interface IVRMenu {
  id: number;
  name: string;
  greeting_url: string;
  timeout_secs: number;
  max_retries: number;
  active: boolean;
  options: IVROption[];
}

const DEST_TYPES = ['queue', 'extension', 'menu', 'voicemail'];

export function IVRMenus() {
  const [menus, setMenus] = useState<IVRMenu[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', greeting_url: '', timeout_secs: '5', max_retries: '3' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [optForm, setOptForm] = useState({ digit: '', dest_type: 'queue', dest_value: '', label: '' });
  const [addingOpt, setAddingOpt] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const res = await tenantApi.listIvrMenus();
    if (res.success && res.data) setMenus(res.data.menus);
    setLoading(false);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name is required'); return; }
    setSaving(true);
    setError(null);
    const res = await tenantApi.createIvrMenu({
      name: form.name.trim(),
      greeting_url: form.greeting_url.trim() || undefined,
      timeout_secs: parseInt(form.timeout_secs) || 5,
      max_retries: parseInt(form.max_retries) || 3,
    });
    setSaving(false);
    if (res.success) {
      setForm({ name: '', greeting_url: '', timeout_secs: '5', max_retries: '3' });
      setShowAdd(false);
      load();
    } else {
      setError(res.error || 'Failed to create IVR menu');
    }
  };

  const handleAddOption = async (menuId: number) => {
    if (!optForm.digit || !optForm.dest_value) return;
    setAddingOpt(true);
    await tenantApi.setIvrOption(menuId, {
      digit: optForm.digit,
      dest_type: optForm.dest_type,
      dest_value: optForm.dest_value,
      label: optForm.label || undefined,
    });
    setAddingOpt(false);
    setOptForm({ digit: '', dest_type: 'queue', dest_value: '', label: '' });
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this IVR menu and all its options?')) return;
    await tenantApi.deleteIvrMenu(id);
    load();
  };

  return (
    <div>
      <div className="page-header">
        <h2>IVR Menus</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ New IVR Menu</button>
      </div>

      {loading ? (
        <div style={{ color: '#a6adc8', padding: 20 }}>Loading…</div>
      ) : menus.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">☎️</div>
          <p>No IVR menus yet</p>
          <p style={{ fontSize: '0.8rem' }}>Create an IVR menu to route inbound callers with digit presses</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {menus.map((menu) => (
            <div key={menu.id} style={{ background: '#1e1e2e', border: '1px solid #313244', borderRadius: 10, overflow: 'hidden' }}>
              {/* Menu header — click to expand */}
              <div
                style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                onClick={() => setExpandedId(expandedId === menu.id ? null : menu.id)}
              >
                <div>
                  <div style={{ fontWeight: 600, color: '#cdd6f4' }}>{menu.name}</div>
                  <div style={{ fontSize: '0.78rem', color: '#6c7086', marginTop: 2 }}>
                    Timeout: {menu.timeout_secs}s · Retries: {menu.max_retries} · {(menu.options ?? []).length} option(s)
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: '0.8rem', color: '#f38ba8' }}
                    onClick={(e) => { e.stopPropagation(); handleDelete(menu.id); }}
                  >
                    Delete
                  </button>
                  <span style={{ color: '#6c7086' }}>{expandedId === menu.id ? '▲' : '▼'}</span>
                </div>
              </div>

              {/* Expanded section */}
              {expandedId === menu.id && (
                <div style={{ padding: '0 18px 16px', borderTop: '1px solid #313244' }}>
                  {menu.greeting_url && (
                    <div style={{ fontSize: '0.8rem', color: '#6c7086', padding: '10px 0' }}>
                      Greeting: {menu.greeting_url}
                    </div>
                  )}

                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: '0.8rem', color: '#a6adc8', marginBottom: 8, fontWeight: 600 }}>DTMF OPTIONS</div>

                    {(menu.options ?? []).length === 0 ? (
                      <div style={{ color: '#585b70', fontSize: '0.8rem', marginBottom: 12 }}>No options yet</div>
                    ) : (
                      <table className="data-table" style={{ marginBottom: 12 }}>
                        <thead>
                          <tr>
                            <th>Digit</th>
                            <th>Type</th>
                            <th>Destination</th>
                            <th>Label</th>
                          </tr>
                        </thead>
                        <tbody>
                          {menu.options.map((opt) => (
                            <tr key={opt.id}>
                              <td><span className="badge badge-active">{opt.digit}</span></td>
                              <td>{opt.dest_type}</td>
                              <td>{opt.dest_value}</td>
                              <td style={{ color: '#6c7086' }}>{opt.label || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {/* Inline add option */}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        style={{ width: 52 }}
                        placeholder="Digit"
                        maxLength={1}
                        value={optForm.digit}
                        onChange={(e) => setOptForm((f) => ({ ...f, digit: e.target.value }))}
                      />
                      <select
                        value={optForm.dest_type}
                        onChange={(e) => setOptForm((f) => ({ ...f, dest_type: e.target.value }))}
                        style={{ width: 110 }}
                      >
                        {DEST_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <input
                        style={{ width: 120 }}
                        placeholder="Destination"
                        value={optForm.dest_value}
                        onChange={(e) => setOptForm((f) => ({ ...f, dest_value: e.target.value }))}
                      />
                      <input
                        style={{ width: 120 }}
                        placeholder="Label (opt)"
                        value={optForm.label}
                        onChange={(e) => setOptForm((f) => ({ ...f, label: e.target.value }))}
                      />
                      <button
                        className="btn btn-primary"
                        style={{ fontSize: '0.82rem' }}
                        disabled={addingOpt || !optForm.digit || !optForm.dest_value}
                        onClick={() => handleAddOption(menu.id)}
                      >
                        {addingOpt ? '…' : 'Add'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>New IVR Menu</h3>
            {error && <div style={{ color: '#f38ba8', fontSize: '0.85rem', marginBottom: 12 }}>{error}</div>}
            <form className="modal-form" onSubmit={handleAdd}>
              <label>
                <span>Menu Name *</span>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Main Menu" required />
              </label>
              <label>
                <span>Greeting Audio URL</span>
                <input value={form.greeting_url} onChange={(e) => setForm((f) => ({ ...f, greeting_url: e.target.value }))} placeholder="https://cdn.example.com/greeting.wav" />
              </label>
              <label>
                <span>Digit Timeout (seconds)</span>
                <input type="number" min="1" max="30" value={form.timeout_secs} onChange={(e) => setForm((f) => ({ ...f, timeout_secs: e.target.value }))} />
              </label>
              <label>
                <span>Max Retries</span>
                <input type="number" min="1" max="10" value={form.max_retries} onChange={(e) => setForm((f) => ({ ...f, max_retries: e.target.value }))} />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create Menu'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
