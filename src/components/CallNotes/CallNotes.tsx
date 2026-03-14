// ============================================================
// CallNotes — in-call notes / comments text area
// ============================================================

import { useState, useRef, useEffect } from 'react';
import { usePhone } from '../../hooks';
import { apiService } from '../../services';
import './CallNotes.css';

export function CallNotes() {
  const { currentCall } = usePhone();
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear notes when a new call starts
  const callIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (currentCall?.callId && currentCall.callId !== callIdRef.current) {
      callIdRef.current = currentCall.callId;
      setNotes('');
      setSaved(false);
    }
  }, [currentCall?.callId]);

  if (!currentCall) return null;

  const handleSave = async () => {
    if (!notes.trim()) return;
    setSaving(true);
    try {
      await apiService.submitCallNotes(currentCall.callId, notes.trim());
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // best effort
    }
    setSaving(false);
  };

  const handleChange = (value: string) => {
    setNotes(value);
    setSaved(false);

    // Auto-save after 3 seconds of no typing
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim()) {
      debounceRef.current = setTimeout(async () => {
        try {
          await apiService.submitCallNotes(currentCall.callId, value.trim());
        } catch { /* silent */ }
      }, 3000);
    }
  };

  return (
    <div className="call-notes">
      <div className="cn-header" onClick={() => setExpanded(!expanded)}>
        <span className="cn-icon">📝</span>
        <span className="cn-title">Call Notes</span>
        {notes.trim() && <span className="cn-badge">●</span>}
        <span className={`cn-chevron ${expanded ? 'cn-expanded' : ''}`}>▸</span>
      </div>

      {expanded && (
        <div className="cn-body">
          <textarea
            className="cn-textarea"
            placeholder="Type your call notes here…"
            value={notes}
            onChange={(e) => handleChange(e.target.value)}
            rows={4}
          />
          <div className="cn-footer">
            <span className="cn-char-count">{notes.length}/2000</span>
            {saved && <span className="cn-saved">✓ Saved</span>}
            <button
              className="cn-save-btn"
              onClick={handleSave}
              disabled={!notes.trim() || saving}
            >
              {saving ? 'Saving…' : 'Save Notes'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
