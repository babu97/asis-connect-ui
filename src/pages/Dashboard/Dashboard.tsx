// ============================================================
// Dashboard — tenant admin overview with stats
// ============================================================

import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { tenantApi } from '../../services/tenantApiService';

export function Dashboard() {
  const { tenant } = useAuth();

  const [stats, setStats] = useState<{
    total: number;
    by_status: Record<string, number>;
    by_source: Record<string, number>;
    unassigned: number;
  } | null>(null);
  const [userCount, setUserCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [statsRes, usersRes] = await Promise.all([
        tenantApi.getLeadStats(),
        tenantApi.listUsers(),
      ]);
      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (usersRes.success && usersRes.data) setUserCount(usersRes.data.count);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="empty-state">
        <p>Loading dashboard…</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h2>Dashboard — {tenant?.name}</h2>
      </div>

      <div className="stat-cards">
        <div className="stat-card">
          <div className="stat-card-label">Total Leads</div>
          <div className="stat-card-value primary">{stats?.total ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Unassigned</div>
          <div className="stat-card-value warning">{stats?.unassigned ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Active Users</div>
          <div className="stat-card-value success">{userCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Plan</div>
          <div className="stat-card-value">{tenant?.name ? 'Standard' : '—'}</div>
        </div>
      </div>

      {/* Lead status breakdown */}
      {stats && Object.keys(stats.by_status).length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ color: '#cdd6f4', fontSize: '1rem', marginBottom: 12 }}>Leads by Status</h3>
          <div className="stat-cards">
            {Object.entries(stats.by_status).map(([status, count]) => (
              <div className="stat-card" key={status}>
                <div className="stat-card-label">{status}</div>
                <div className="stat-card-value">{count}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lead source breakdown */}
      {stats && Object.keys(stats.by_source).length > 0 && (
        <div>
          <h3 style={{ color: '#cdd6f4', fontSize: '1rem', marginBottom: 12 }}>Leads by Source</h3>
          <div className="stat-cards">
            {Object.entries(stats.by_source).map(([source, count]) => (
              <div className="stat-card" key={source}>
                <div className="stat-card-label">{source}</div>
                <div className="stat-card-value">{count}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
