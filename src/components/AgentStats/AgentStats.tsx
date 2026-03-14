// ============================================================
// AgentStats — real-time agent performance dashboard
// ============================================================

import { useEffect, useState, useCallback } from 'react';
import { apiService } from '../../services';
import './AgentStats.css';

interface Stats {
  agentUser: string;
  callsToday: number;
  talkTimeSecs: number;
  pauseTimeSecs: number;
  waitTimeSecs: number;
  loginTimeSecs: number;
  loginTime: string;
  sessions: number;
  pauses: number;
  pauseCode: string;
  status: string;
  campaignId: string;
  fullName: string;
  dispositions: Record<string, number>;
  manualCalls: number;
  manualTalkSecs: number;
}

export function AgentStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiService.getAgentStats();
    if (res.success && res.data) {
      setStats(res.data as Stats);
    } else {
      setError(res.error ?? 'Failed to load stats');
    }
    setLoading(false);
    setLastRefresh(new Date());
  }, []);

  // Initial fetch + auto-refresh every 30s
  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 30_000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  return (
    <div className="agent-stats">
      <div className="stats-header">
        <h3 className="stats-title">📊 Agent Dashboard</h3>
        <button className="stats-refresh" onClick={fetchStats} disabled={loading}>
          {loading ? '↻' : '⟳'} Refresh
        </button>
      </div>

      {error && <div className="stats-error">{error}</div>}

      {stats && (
        <>
          {/* Agent identity banner */}
          <div className="stats-agent-banner">
            <span className={`stats-status-badge stats-status-${stats.status.toLowerCase()}`}>
              {stats.status}
            </span>
            {stats.pauseCode && (
              <span className="stats-pause-code">{stats.pauseCode}</span>
            )}
            {stats.fullName && (
              <span className="stats-agent-name">{stats.fullName}</span>
            )}
            {stats.campaignId && (
              <span className="stats-campaign">{stats.campaignId}</span>
            )}
          </div>

          {/* Top-level KPIs — 2 rows */}
          <div className="stats-grid">
            <StatCard
              label="Calls Today"
              value={String(stats.callsToday)}
              icon="📞"
              color="#89b4fa"
            />
            <StatCard
              label="Login Time"
              value={stats.loginTime || formatDuration(stats.loginTimeSecs)}
              icon="🕒"
              color="#94e2d5"
            />
            <StatCard
              label="Sessions"
              value={String(stats.sessions)}
              icon="🔑"
              color="#cba6f7"
            />
            <StatCard
              label="Pauses"
              value={String(stats.pauses)}
              icon="⏸️"
              color="#f9e2af"
            />
          </div>

          <div className="stats-grid">
            <StatCard
              label="Talk Time"
              value={formatDuration(stats.talkTimeSecs)}
              icon="🗣️"
              color="#a6e3a1"
            />
            <StatCard
              label="Pause Time"
              value={formatDuration(stats.pauseTimeSecs)}
              icon="☕"
              color="#f9e2af"
            />
            <StatCard
              label="Wait Time"
              value={formatDuration(stats.waitTimeSecs)}
              icon="⏳"
              color="#cba6f7"
            />
            <StatCard
              label="Extension"
              value={stats.agentUser}
              icon="📱"
              color="#89b4fa"
            />
          </div>

          {/* Outbound / Manual Calls section */}
          {(stats.manualCalls > 0 || stats.callsToday > 0) && (
            <div className="stats-outbound-section">
              <span className="stats-section-title">📡 Outbound Activity</span>
              <div className="outbound-metrics">
                <div className="outbound-ring">
                  <svg viewBox="0 0 36 36" className="outbound-ring-svg">
                    <circle
                      className="outbound-ring-bg"
                      cx="18" cy="18" r="15.5"
                      fill="none" strokeWidth="3"
                    />
                    <circle
                      className="outbound-ring-fill"
                      cx="18" cy="18" r="15.5"
                      fill="none" strokeWidth="3"
                      strokeDasharray={`${Math.min(100, (stats.manualCalls / Math.max(stats.callsToday, 1)) * 100)} 100`}
                      strokeLinecap="round"
                    />
                    <text x="18" y="18" className="outbound-ring-num">
                      {stats.manualCalls}
                    </text>
                    <text x="18" y="23" className="outbound-ring-label">
                      calls
                    </text>
                  </svg>
                </div>
                <div className="outbound-detail-list">
                  <div className="outbound-detail-row">
                    <span className="outbound-detail-label">Manual Dials</span>
                    <span className="outbound-detail-value outbound-highlight">{stats.manualCalls}</span>
                  </div>
                  <div className="outbound-detail-row">
                    <span className="outbound-detail-label">Talk Time</span>
                    <span className="outbound-detail-value">{formatDuration(stats.manualTalkSecs)}</span>
                  </div>
                  <div className="outbound-detail-row">
                    <span className="outbound-detail-label">Avg Duration</span>
                    <span className="outbound-detail-value">
                      {stats.manualCalls > 0
                        ? formatDuration(Math.round(stats.manualTalkSecs / stats.manualCalls))
                        : '—'}
                    </span>
                  </div>
                  <div className="outbound-detail-row">
                    <span className="outbound-detail-label">% of Total</span>
                    <span className="outbound-detail-value">
                      {stats.callsToday > 0
                        ? `${Math.round((stats.manualCalls / stats.callsToday) * 100)}%`
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Time distribution bar */}
          {stats.loginTimeSecs > 0 && (
            <div className="stats-section">
              <span className="stats-section-title">Time Distribution</span>
              <TimeBar
                talk={stats.talkTimeSecs}
                pause={stats.pauseTimeSecs}
                wait={stats.waitTimeSecs}
                idle={Math.max(0, stats.loginTimeSecs - stats.talkTimeSecs - stats.pauseTimeSecs - stats.waitTimeSecs)}
              />
            </div>
          )}
        </>
      )}

      <div className="stats-footer">
        Last updated: {lastRefresh.toLocaleTimeString()}
      </div>
    </div>
  );
}

// ---- Sub-components ----

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: string;
  color: string;
}) {
  return (
    <div className="stat-card" style={{ borderColor: color }}>
      <span className="stat-icon">{icon}</span>
      <div className="stat-body">
        <span className="stat-value">{value}</span>
        <span className="stat-label">{label}</span>
      </div>
    </div>
  );
}

function TimeBar({
  talk,
  pause,
  wait,
  idle,
}: {
  talk: number;
  pause: number;
  wait: number;
  idle: number;
}) {
  const total = talk + pause + wait + idle || 1;
  const talkPct = Math.round((talk / total) * 100);
  const pausePct = Math.round((pause / total) * 100);
  const waitPct = Math.round((wait / total) * 100);
  const idlePct = Math.max(0, 100 - talkPct - pausePct - waitPct);

  return (
    <div className="time-bar-container">
      <div className="time-bar">
        {talkPct > 0 && (
          <div className="time-bar-seg time-bar-talk" style={{ width: `${talkPct}%` }} />
        )}
        {pausePct > 0 && (
          <div className="time-bar-seg time-bar-pause" style={{ width: `${pausePct}%` }} />
        )}
        {waitPct > 0 && (
          <div className="time-bar-seg time-bar-wait" style={{ width: `${waitPct}%` }} />
        )}
        {idlePct > 0 && (
          <div className="time-bar-seg time-bar-idle" style={{ width: `${idlePct}%` }} />
        )}
      </div>
      <div className="time-bar-legend">
        <span className="tbl-item"><span className="tbl-dot" style={{ background: '#a6e3a1' }} /> Talk {talkPct}%</span>
        <span className="tbl-item"><span className="tbl-dot" style={{ background: '#f9e2af' }} /> Pause {pausePct}%</span>
        <span className="tbl-item"><span className="tbl-dot" style={{ background: '#cba6f7' }} /> Wait {waitPct}%</span>
        <span className="tbl-item"><span className="tbl-dot" style={{ background: '#585b70' }} /> Idle {idlePct}%</span>
      </div>
    </div>
  );
}

// ---- Helpers ----

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}
