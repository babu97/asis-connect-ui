// ============================================================
// DispositionPanel — post-call wrap-up code selector
// ============================================================

import { useEffect, useState } from 'react';
import { usePhone } from '../../hooks';
import { apiService } from '../../services';
import { useToast } from '../Toast';
import type { DispositionCode } from '../../types';
import './DispositionPanel.css';

export function DispositionPanel() {
  const { agentStatus, setAgentStatus } = usePhone();
  const toast = useToast();
  const [dispositions, setDispositions] = useState<DispositionCode[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notes, setNotes] = useState('');

  // Fetch dispositions when entering WRAP_UP
  useEffect(() => {
    if (agentStatus !== 'WRAP_UP') return;
    setSelected(null);
    setNotes('');
    apiService.getDispositions().then((res) => {
      if (res.success && res.data) {
        setDispositions(res.data);
      }
    });
  }, [agentStatus]);

  if (agentStatus !== 'WRAP_UP') return null;

  const handleSubmit = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      // Get the last call ID from localStorage history
      const history = localStorage.getItem('asis_call_history');
      let callId = '';
      if (history) {
        try {
          const parsed = JSON.parse(history);
          if (parsed.length > 0) callId = parsed[0].id;
        } catch { /* ignore */ }
      }

      if (callId) {
        await apiService.submitDisposition(callId, selected);
      }

      // If notes were entered, save them
      if (notes.trim()) {
        await apiService.submitCallNotes(callId, notes.trim()).catch(() => {});
      }
    } catch {
      // best effort
    }

    setSubmitting(false);
    toast.success('Disposition submitted', 'Wrap-Up');
    // Move to READY
    await setAgentStatus('READY');
  };

  const handleSkip = async () => {
    await setAgentStatus('READY');
  };

  // Group dispositions by category
  const positive = dispositions.filter((d) => d.category === 'positive');
  const negative = dispositions.filter((d) => d.category === 'negative');
  const neutral = dispositions.filter((d) => d.category !== 'positive' && d.category !== 'negative');

  return (
    <div className="disposition-panel">
      <h3 className="dispo-title">Call Wrap-Up</h3>
      <p className="dispo-subtitle">Select a disposition code for this call</p>

      <div className="dispo-groups">
        {positive.length > 0 && (
          <div className="dispo-group">
            <span className="dispo-group-label positive">Positive</span>
            <div className="dispo-buttons">
              {positive.map((d) => (
                <button
                  key={d.code}
                  className={`dispo-btn dispo-positive ${selected === d.code ? 'dispo-selected' : ''}`}
                  onClick={() => setSelected(d.code)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {neutral.length > 0 && (
          <div className="dispo-group">
            <span className="dispo-group-label neutral">General</span>
            <div className="dispo-buttons">
              {neutral.map((d) => (
                <button
                  key={d.code}
                  className={`dispo-btn dispo-neutral ${selected === d.code ? 'dispo-selected' : ''}`}
                  onClick={() => setSelected(d.code)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {negative.length > 0 && (
          <div className="dispo-group">
            <span className="dispo-group-label negative">Negative</span>
            <div className="dispo-buttons">
              {negative.map((d) => (
                <button
                  key={d.code}
                  className={`dispo-btn dispo-negative ${selected === d.code ? 'dispo-selected' : ''}`}
                  onClick={() => setSelected(d.code)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <textarea
        className="dispo-notes"
        placeholder="Add call notes (optional)…"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
      />

      <div className="dispo-actions">
        <button
          className="btn dispo-submit"
          onClick={handleSubmit}
          disabled={!selected || submitting}
        >
          {submitting ? 'Submitting…' : 'Submit & Go Ready'}
        </button>
        <button className="btn dispo-skip" onClick={handleSkip}>
          Skip
        </button>
      </div>
    </div>
  );
}
