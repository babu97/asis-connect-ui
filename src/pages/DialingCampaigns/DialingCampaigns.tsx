// ============================================================
// DialingCampaigns — manage outbound campaigns and dialing modes
// ============================================================

import { useEffect, useState, type FormEvent } from 'react';
import { tenantApi } from '../../services/tenantApiService';
import './DialingCampaigns.css';

const DIALING_MODES = [
  { value: 'manual', label: 'Manual', description: 'Agent manually dials each call' },
  { value: 'preview', label: 'Preview', description: 'Agent reviews lead before dialing' },
  { value: 'progressive', label: 'Progressive', description: 'Auto-dials next lead when agent is ready' },
  { value: 'power', label: 'Power', description: 'Dials at a set ratio per agent' },
  { value: 'predictive', label: 'Predictive', description: 'Algorithmic dialing to maximize agent talk time' },
];

const needsRatio = (mode: string) => ['power', 'predictive'].includes(mode);

interface Campaign {
  id: number;
  name: string;
  vicidial_campaign_id: string;
  dialing_mode: string;
  dial_ratio: number;
  active: boolean;
}

export function DialingCampaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '', vicidial_campaign_id: '', dialing_mode: 'progressive',
    dial_ratio: '1', amd_enabled: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<{ id: number; mode: string; ratio: string; amd: boolean } | null>(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const res = await tenantApi.listCampaigns();
    if (res.success && res.data) setCampaigns(res.data.campaigns);
    setLoading(false);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name is required'); return; }
    setSaving(true);
    setError(null);
    const res = await tenantApi.createCampaign({
      name: form.name.trim(),
      vicidial_campaign_id: form.vicidial_campaign_id.trim() || undefined,
      dialing_mode: form.dialing_mode,
      dial_ratio: parseFloat(form.dial_ratio) || 1,
      amd_enabled: form.amd_enabled,
    });
    setSaving(false);
    if (res.success) {
      setForm({ name: '', vicidial_campaign_id: '', dialing_mode: 'progressive', dial_ratio: '1', amd_enabled: false });
      setShowAdd(false);
      load();
    } else {
      setError(res.error || 'Failed to create campaign');
    }
  };

  const handleSaveMode = async (c: Campaign) => {
    if (!editMode) return;
    await tenantApi.setDialingMode(c.id, editMode.mode, parseFloat(editMode.ratio) || 1, editMode.amd);
    setEditMode(null);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this campaign?')) return;
    await tenantApi.deleteCampaign(id);
    load();
  };

  const modeLabel = (mode: string) => DIALING_MODES.find((m) => m.value === mode)?.label || mode;
  const modeDesc = (mode: string) => DIALING_MODES.find((m) => m.value === mode)?.description || '';

  return (
    <div>
      <div className="page-header">
        <h2>Outbound Campaigns</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ New Campaign</button>
      </div>

      {loading ? (
        <div className="loading-state">Loading…</div>
      ) : campaigns.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <p>No campaigns yet</p>
          <p style={{ fontSize: '0.8rem' }}>Create a campaign to configure dialing modes</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {campaigns.map((c) => (
            <div key={c.id} className="campaign-card">
              <div className="campaign-card-header">
                <div>
                  <div className="campaign-name">{c.name}</div>
                  {c.vicidial_campaign_id && (
                    <div className="campaign-vd-id">ViciDial: {c.vicidial_campaign_id}</div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className={`badge badge-${c.active ? 'active' : 'disabled'}`}>{c.active ? 'Active' : 'Inactive'}</span>
                  <button className="btn btn-ghost" style={{ fontSize: '0.8rem' }}
                    onClick={() => setEditMode({ id: c.id, mode: c.dialing_mode, ratio: String(c.dial_ratio), amd: false })}>
                    Edit Mode
                  </button>
                  <button className="btn btn-ghost" style={{ fontSize: '0.8rem', color: '#f38ba8' }} onClick={() => handleDelete(c.id)}>
                    Delete
                  </button>
                </div>
              </div>

              <div className="campaign-mode-row">
                <span className="mode-badge">{modeLabel(c.dialing_mode)}</span>
                {needsRatio(c.dialing_mode) && (
                  <span className="mode-ratio">Ratio: {c.dial_ratio}x</span>
                )}
                <span className="mode-description">{modeDesc(c.dialing_mode)}</span>
              </div>

              {editMode?.id === c.id && (
                <div className="mode-editor">
                  <select
                    value={editMode.mode}
                    onChange={(e) => setEditMode((em) => em ? { ...em, mode: e.target.value } : em)}
                  >
                    {DIALING_MODES.map((m) => (
                      <option key={m.value} value={m.value}>{m.label} — {m.description}</option>
                    ))}
                  </select>
                  {needsRatio(editMode.mode) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label style={{ fontSize: '0.85rem', color: '#a6adc8', whiteSpace: 'nowrap' }}>Dial ratio:</label>
                      <input type="number" min="1" max="10" step="0.5" value={editMode.ratio}
                        onChange={(e) => setEditMode((em) => em ? { ...em, ratio: e.target.value } : em)}
                        style={{ width: 70 }} />
                    </div>
                  )}
                  {editMode.mode === 'predictive' && (
                    <label className="amd-toggle">
                      <input type="checkbox" checked={editMode.amd}
                        onChange={(e) => setEditMode((em) => em ? { ...em, amd: e.target.checked } : em)} />
                      <span>Enable AMD (Answering Machine Detection)</span>
                    </label>
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-primary" style={{ fontSize: '0.85rem' }} onClick={() => handleSaveMode(c)}>Save</button>
                    <button className="btn btn-ghost" style={{ fontSize: '0.85rem' }} onClick={() => setEditMode(null)}>Cancel</button>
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
            <h3>New Outbound Campaign</h3>
            {error && <div style={{ color: '#f38ba8', fontSize: '0.85rem', marginBottom: 12 }}>{error}</div>}
            <form className="modal-form" onSubmit={handleAdd}>
              <label>
                <span>Campaign Name *</span>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Summer Sales" required />
              </label>
              <label>
                <span>ViciDial Campaign ID</span>
                <input value={form.vicidial_campaign_id} onChange={(e) => setForm((f) => ({ ...f, vicidial_campaign_id: e.target.value }))} placeholder="e.g. OUTBOUND1" />
              </label>
              <label>
                <span>Dialing Mode</span>
                <select value={form.dialing_mode} onChange={(e) => setForm((f) => ({ ...f, dialing_mode: e.target.value }))}>
                  {DIALING_MODES.map((m) => (
                    <option key={m.value} value={m.value}>{m.label} — {m.description}</option>
                  ))}
                </select>
              </label>
              {needsRatio(form.dialing_mode) && (
                <label>
                  <span>Dial Ratio (lines per agent)</span>
                  <input type="number" min="1" max="10" step="0.5" value={form.dial_ratio}
                    onChange={(e) => setForm((f) => ({ ...f, dial_ratio: e.target.value }))} />
                </label>
              )}
              {form.dialing_mode === 'predictive' && (
                <label className="amd-toggle">
                  <input type="checkbox" checked={form.amd_enabled}
                    onChange={(e) => setForm((f) => ({ ...f, amd_enabled: e.target.checked }))} />
                  <span>Enable AMD (Answering Machine Detection)</span>
                </label>
              )}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create Campaign'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
