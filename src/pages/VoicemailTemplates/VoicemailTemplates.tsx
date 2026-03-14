// ============================================================
// VoicemailTemplates — manage pre-recorded voicemail drops
// ============================================================

import { useEffect, useState, type FormEvent } from 'react';
import { tenantApi } from '../../services/tenantApiService';

interface Template {
  id: number;
  name: string;
  file_url: string;
  file_name?: string;
  duration_secs: number;
  created_at: string;
}

export function VoicemailTemplates() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', file_url: '', file_name: '', duration_secs: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const res = await tenantApi.listVoicemailTemplates();
    if (res.success && res.data) setTemplates(res.data.templates);
    setLoading(false);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.file_url.trim()) {
      setError('Name and file URL are required');
      return;
    }
    setSaving(true);
    setError(null);
    const res = await tenantApi.createVoicemailTemplate({
      name: form.name.trim(),
      file_url: form.file_url.trim(),
      file_name: form.file_name.trim() || undefined,
      duration_secs: form.duration_secs ? parseInt(form.duration_secs) : undefined,
    });
    setSaving(false);
    if (res.success) {
      setForm({ name: '', file_url: '', file_name: '', duration_secs: '' });
      setShowAdd(false);
      load();
    } else {
      setError(res.error || 'Failed to create template');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this voicemail template?')) return;
    await tenantApi.deleteVoicemailTemplate(id);
    load();
  };

  return (
    <div>
      <div className="page-header">
        <h2>Voicemail Templates</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          + Add Template
        </button>
      </div>

      {loading ? (
        <div style={{ color: '#a6adc8', padding: 20 }}>Loading…</div>
      ) : templates.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📨</div>
          <p>No voicemail templates yet</p>
          <p style={{ fontSize: '0.8rem' }}>Add a pre-recorded audio URL to enable one-click voicemail drop</p>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>File</th>
              <th>Duration</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {templates.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td style={{ color: '#6c7086', fontSize: '0.8rem', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.file_name || t.file_url}
                </td>
                <td>{t.duration_secs > 0 ? `${t.duration_secs}s` : '—'}</td>
                <td style={{ color: '#6c7086', fontSize: '0.8rem' }}>
                  {new Date(t.created_at).toLocaleDateString()}
                </td>
                <td>
                  <button className="btn btn-ghost" style={{ color: '#f38ba8' }} onClick={() => handleDelete(t.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Add Voicemail Template</h3>
            {error && <div style={{ color: '#f38ba8', fontSize: '0.85rem', marginBottom: 12 }}>{error}</div>}
            <form className="modal-form" onSubmit={handleAdd}>
              <label>
                <span>Template Name *</span>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Sales Follow-Up"
                  required
                />
              </label>
              <label>
                <span>Audio File URL *</span>
                <input
                  value={form.file_url}
                  onChange={(e) => setForm((f) => ({ ...f, file_url: e.target.value }))}
                  placeholder="https://cdn.example.com/voicemail.wav"
                  required
                />
              </label>
              <label>
                <span>File Name (optional)</span>
                <input
                  value={form.file_name}
                  onChange={(e) => setForm((f) => ({ ...f, file_name: e.target.value }))}
                  placeholder="sales_followup.wav"
                />
              </label>
              <label>
                <span>Duration (seconds)</span>
                <input
                  type="number"
                  min="0"
                  value={form.duration_secs}
                  onChange={(e) => setForm((f) => ({ ...f, duration_secs: e.target.value }))}
                  placeholder="30"
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Add Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
