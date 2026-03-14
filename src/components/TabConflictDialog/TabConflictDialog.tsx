// ============================================================
// TabConflictDialog — shown when another tab has an active session
// ============================================================

import './TabConflictDialog.css';

interface Props {
  agentId: string;
  onTakeOver: () => void;
  onStayHere: () => void;
}

export function TabConflictDialog({ agentId, onTakeOver, onStayHere }: Props) {
  return (
    <div className="tab-conflict-overlay">
      <div className="tab-conflict-dialog">
        <div className="tab-conflict-icon">&#9888;</div>
        <h3>Session Active in Another Tab</h3>
        <p>
          Agent <strong>{agentId}</strong> is already logged in on another browser tab.
          Only one tab can control ViciDial at a time.
        </p>
        <p className="tab-conflict-sub">
          What would you like to do?
        </p>
        <div className="tab-conflict-actions">
          <button className="btn-takeover" onClick={onTakeOver}>
            Use This Tab
            <span className="btn-hint">Log out the other tab</span>
          </button>
          <button className="btn-stay" onClick={onStayHere}>
            Cancel
            <span className="btn-hint">Keep the other tab active</span>
          </button>
        </div>
      </div>
    </div>
  );
}
