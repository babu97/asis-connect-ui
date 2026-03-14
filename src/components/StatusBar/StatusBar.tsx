// ============================================================
// StatusBar — agent status indicator + controls
// ============================================================

import { usePhone } from '../../hooks';
import type { AgentStatus } from '../../types';
import './StatusBar.css';

const STATUS_OPTIONS: { value: AgentStatus; label: string }[] = [
  { value: 'READY', label: 'Ready' },
  { value: 'NOT_READY', label: 'Not Ready' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'BREAK', label: 'Break' },
  { value: 'BUSY', label: 'Busy' },
];

export function StatusBar() {
  const { agentSession, agentStatus, sipRegistered, logout, setAgentStatus } =
    usePhone();

  if (!agentSession) return null;

  return (
    <header className="status-bar">
      <div className="status-left">
        <span className="app-name">ASIS Connect</span>
        <span className="agent-id">Agent: {agentSession.agentId}</span>
        <span className="campaign">Campaign: {agentSession.campaign}</span>
      </div>

      <div className="status-center">
        <span className={`sip-indicator ${sipRegistered ? 'sip-ok' : 'sip-fail'}`}>
          SIP {sipRegistered ? 'Registered' : 'Disconnected'}
        </span>
        <span className={`agent-status status-${agentStatus.toLowerCase().replace('_', '-')}`}>
          {agentStatus.replace('_', ' ')}
        </span>
      </div>

      <div className="status-right">
        {agentStatus !== 'IN_CALL' && agentStatus !== 'WRAP_UP' && agentStatus !== 'RINGING' && (
          <select
            value={agentStatus}
            onChange={(e) => setAgentStatus(e.target.value as AgentStatus)}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
        <button className="logout-btn" onClick={logout}>
          Logout
        </button>
      </div>
    </header>
  );
}
