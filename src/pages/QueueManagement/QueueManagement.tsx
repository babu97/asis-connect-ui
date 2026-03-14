// ============================================================
// QueueManagement — manage inbound ACD queues with live status
// ============================================================

import { useEffect, useState, type FormEvent } from 'react';
import { tenantApi } from '../../services/tenantApiService';
import './QueueManagement.css';

interface Queue {
  id: number;
  name: string;
  vicidial_campaign_id: string;
  max_wait_secs: number;
  overflow_dest: string;
  active: boolean;
}

interface QueueStatus {
  depth: number;
  avg_wait_secs: number;
  agents_ready: number;
}

export function QueueManagement() {
  const [queues, setQueues] = useState<Queue[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', vicidial_campaign_id: '', max_wait_secs: '300', overflow_dest: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Record<number, QueueStatus>>({});

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const res = await tenantApi.listQueues();
    if (res.success && res.data) {
      setQueues(res.data.queues);
      res.data.queues.forEach((q: Queue) => refreshStatus(q.id));
    }
    setLoading(false);
  };

  const refreshStatus = async (queueId: number) => {
    const res = await tenantApi.getQueueStatus(queueId);
    if (res.success && res.data) {
      setStatuses((prev) => ({ ...prev, [queueId]: res.data! }));
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name is required'); return; }
    setSaving(true);
    setError(null);
    const res = await tenantApi.createQueue({
      name: form.name.trim(),
      vicidial_campaign_id: form.vicidial_campaign_id.trim() || undefined,
      max_wait_secs: parseInt(form.max_wait_secs) || 300,
      overflow_dest: form.overflow_dest.trim() || undefined,
    });
    setSaving(false);
    if (res.success) {
      setForm({ name: '', vicidial_campaign_id: '', max_wait_secs: '300', overflow_dest: '' });
      setShowAdd(false);
      load();
    } else {
      setError(res.error || 'Failed to create queue');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this queue?')) return;
    await tenantApi.deleteQueue(id);
    load();
  };

  return (
    <div>
      <div className="page-header">
        <h2>Inbound Queues</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" onClick={load} disabled={loading}>↻ Refresh</button>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ New Queue</button>
        </div>
      </div>

      {loading ? (
        <div style={{ color: '#a6adc8', padding: 20 }}>Loading…</div>
      ) : queues.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📥</div>
          <p>No inbound queues</p>
          <p style={{ fontSize: '0.8rem' }}>Create a queue to start routing inbound calls</p>
        </div>
      ) : (
        <div className="queue-grid">
          {queues.map((q) => {
            const s = statuses[q.id];
            return (
              <div key={q.id} className="queue-card">
                <div className="queue-card-header">
                  <div>
                    <div className="queue-name">{q.name}</div>
                    {q.vicidial_campaign_id && (
                      <div className="queue-vd-id">ViciDial: {q.vicidial_campaign_id}</div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={() => refreshStatus(q.id)}>↻</button>
                    <button className="btn btn-ghost" style={{ color: '#f38ba8', fontSize: '0.8rem' }} onClick={() => handleDelete(q.id)}>Delete</button>
                  </div>
                </div>

                <div className="queue-stats">
                  <div className="queue-stat">
                    <div className={`queue-stat-value ${s && s.depth > 0 ? 'stat-busy' : ''}`}>{s?.depth ?? '—'}</div>
                    <div className="queue-stat-label">In Queue</div>
                  </div>
                  <div className="queue-stat">
                    <div className={`queue-stat-value ${s && s.agents_ready > 0 ? 'stat-ready' : ''}`}>{s?.agents_ready ?? '—'}</div>
                    <div className="queue-stat-label">Agents Ready</div>
                  </div>
                  <div className="queue-stat">
                    <div className="queue-stat-value">{s?.avg_wait_secs != null ? `${s.avg_wait_secs}s` : '—'}</div>
                    <div className="queue-stat-label">Avg Wait</div>
                  </div>
                </div>

                <div className="queue-settings">
                  <span>Max wait: {q.max_wait_secs}s</span>
                  {q.overflow_dest && <span>Overflow → {q.overflow_dest}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>New Inbound Queue</h3>
            {error && <div style={{ color: '#f38ba8', fontSize: '0.85rem', marginBottom: 12 }}>{error}</div>}
            <form className="modal-form" onSubmit={handleAdd}>
              <label>
                <span>Queue Name *</span>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Sales Queue" required />
              </label>
              <label>
                <span>ViciDial Campaign ID</span>
                <input value={form.vicidial_campaign_id} onChange={(e) => setForm((f) => ({ ...f, vicidial_campaign_id: e.target.value }))} placeholder="e.g. SALES_IN" />
              </label>
              <label>
                <span>Max Wait (seconds)</span>
                <input type="number" min="30" max="3600" value={form.max_wait_secs} onChange={(e) => setForm((f) => ({ ...f, max_wait_secs: e.target.value }))} />
              </label>
              <label>
                <span>Overflow Destination</span>
                <input value={form.overflow_dest} onChange={(e) => setForm((f) => ({ ...f, overflow_dest: e.target.value }))} placeholder="e.g. 9999 or voicemail" />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create Queue'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
