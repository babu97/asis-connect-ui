// ============================================================
// CampaignManagement — view ViciDial campaigns, assign agents
//
// Campaigns live in ViciDial (not the CRM DB), so this page
// fetches them via the existing /api/campaigns endpoint and
// shows a mapping of which tenant agents are linked.
// ============================================================

import { useEffect, useState, type FormEvent } from 'react';
import { apiService } from '../../services';
import { tenantApi } from '../../services/tenantApiService';
import type { CampaignInfo, TenantUser } from '../../types';

export function CampaignManagement() {
  const [campaigns, setCampaigns] = useState<CampaignInfo[]>([]);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // For the "assign agent" modal
  const [showAssign, setShowAssign] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<CampaignInfo | null>(null);
  const [assignForm, setAssignForm] = useState({ vicidial_user: '', phone_extension: '' });
  const [assignUserId, setAssignUserId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);

    // Get users — need at least one ViciDial user to fetch campaigns
    const usersRes = await tenantApi.listUsers();
    if (usersRes.success && usersRes.data) {
      setUsers(usersRes.data.users);

      // Pick the first user with a vicidial_user to fetch campaigns
      const agentWithVici = usersRes.data.users.find((u) => u.vicidial_user);
      if (agentWithVici?.vicidial_user) {
        const campRes = await apiService.fetchCampaigns(agentWithVici.vicidial_user);
        if (campRes.success && campRes.data) {
          setCampaigns(campRes.data.campaigns);
        }
      } else {
        setError('No users have a ViciDial user ID assigned. Assign one to fetch campaigns.');
      }
    }
    setLoading(false);
  };

  const openAssign = (campaign: CampaignInfo) => {
    setSelectedCampaign(campaign);
    setAssignUserId(null);
    setAssignForm({ vicidial_user: '', phone_extension: '' });
    setShowAssign(true);
  };

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignUserId) return;
    setSaving(true);

    const payload: Record<string, string> = {};
    if (assignForm.vicidial_user) payload.vicidial_user = assignForm.vicidial_user;
    if (assignForm.phone_extension) payload.phone_extension = assignForm.phone_extension;

    await tenantApi.updateUser(assignUserId, payload);
    setSaving(false);
    setShowAssign(false);
    loadData();
  };

  // Group users by whether they have vicidial_user
  const assignedAgents = users.filter((u) => u.vicidial_user);
  const unassignedAgents = users.filter((u) => !u.vicidial_user);

  return (
    <div>
      <div className="page-header">
        <h2>Campaigns &amp; Agents</h2>
        <button className="btn btn-ghost" onClick={loadData} disabled={loading}>
          {loading ? 'Loading…' : '↻ Refresh'}
        </button>
      </div>

      {error && (
        <div style={{ color: '#f9e2af', background: 'rgba(249,226,175,0.08)', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: '0.85rem' }}>
          {error}
        </div>
      )}

      {/* ── Campaign Cards ── */}
      <h3 style={{ color: '#cdd6f4', fontSize: '1rem', marginBottom: 12 }}>ViciDial Campaigns</h3>
      {campaigns.length === 0 && !loading ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <p>No campaigns found</p>
          <p style={{ fontSize: '0.8rem' }}>Assign a ViciDial user ID to an agent first</p>
        </div>
      ) : (
        <div className="stat-cards" style={{ marginBottom: 32 }}>
          {campaigns.map((c) => (
            <div className="stat-card" key={c.id} style={{ cursor: 'pointer' }} onClick={() => openAssign(c)}>
              <div className="stat-card-label">Campaign</div>
              <div className="stat-card-value" style={{ fontSize: '1.1rem' }}>{c.name}</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <span className="badge badge-active">{c.id}</span>
                <span className="badge badge-agent">{c.dialMethod}</span>
              </div>
              <div style={{ color: '#585b70', fontSize: '0.75rem', marginTop: 8 }}>
                {assignedAgents.length} agents assigned • Click to assign
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Agent Assignment Table ── */}
      <h3 style={{ color: '#cdd6f4', fontSize: '1rem', marginBottom: 12 }}>Agent ViciDial Mapping</h3>
      <table className="data-table">
        <thead>
          <tr>
            <th>Agent Name</th>
            <th>Email</th>
            <th>ViciDial User</th>
            <th>Extension</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {assignedAgents.map((u) => (
            <tr key={u.id}>
              <td>{u.full_name}</td>
              <td style={{ color: '#6c7086' }}>{u.email}</td>
              <td><span className="badge badge-active">{u.vicidial_user}</span></td>
              <td>{u.phone_extension ?? '—'}</td>
              <td><span className={`badge badge-${u.status}`}>{u.status}</span></td>
            </tr>
          ))}
          {unassignedAgents.map((u) => (
            <tr key={u.id} style={{ opacity: 0.6 }}>
              <td>{u.full_name}</td>
              <td style={{ color: '#6c7086' }}>{u.email}</td>
              <td style={{ color: '#585b70' }}>Not assigned</td>
              <td>{u.phone_extension ?? '—'}</td>
              <td><span className={`badge badge-${u.status}`}>{u.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* ── Assign Agent Modal ── */}
      {showAssign && selectedCampaign && (
        <div className="modal-backdrop" onClick={() => setShowAssign(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Assign Agent to "{selectedCampaign.name}"</h3>
            <form className="modal-form" onSubmit={handleAssign}>
              <label>
                <span>Select Agent</span>
                <select
                  value={assignUserId ?? ''}
                  onChange={(e) => setAssignUserId(Number(e.target.value) || null)}
                  required
                >
                  <option value="">Choose an agent…</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.email})
                      {u.vicidial_user ? ` — VD: ${u.vicidial_user}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>ViciDial User ID</span>
                <input
                  value={assignForm.vicidial_user}
                  onChange={(e) => setAssignForm((f) => ({ ...f, vicidial_user: e.target.value }))}
                  placeholder="e.g. 8080"
                />
              </label>
              <label>
                <span>Phone Extension</span>
                <input
                  value={assignForm.phone_extension}
                  onChange={(e) => setAssignForm((f) => ({ ...f, phone_extension: e.target.value }))}
                  placeholder="e.g. 8001"
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAssign(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving || !assignUserId}>
                  {saving ? 'Saving…' : 'Assign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
