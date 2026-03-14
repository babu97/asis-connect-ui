// ============================================================
// CallHistory — displays a scrollable log of past calls
// ============================================================

import { useState, useCallback } from 'react';
import type { CallHistoryEntry } from '../../types';
import { apiService } from '../../services';
import './CallHistory.css';

interface Props {
  entries: CallHistoryEntry[];
  onCall?: (number: string) => void;
}

function formatDuration(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function formatTime(date: Date): string {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(date: Date): string {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

type FilterType = 'all' | 'inbound' | 'outbound' | 'missed';

export function CallHistory({ entries, onCall }: Props) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [smsModal, setSmsModal] = useState<{ number: string; entryId: string } | null>(null);
  const [smsText, setSmsText] = useState('');
  const [smsSending, setSmsSending] = useState(false);
  const [smsResult, setSmsResult] = useState<'sent' | 'error' | null>(null);

  const handleCopy = useCallback(async (number: string, entryId: string) => {
    try {
      await navigator.clipboard.writeText(number);
      setCopiedId(entryId);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // fallback
      const ta = document.createElement('textarea');
      ta.value = number;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedId(entryId);
      setTimeout(() => setCopiedId(null), 1500);
    }
  }, []);

  const handleSms = useCallback((number: string, entryId: string) => {
    setSmsModal({ number, entryId });
    setSmsText('');
    setSmsResult(null);
  }, []);

  const handleSendSms = useCallback(async () => {
    if (!smsModal || !smsText.trim()) return;
    setSmsSending(true);
    setSmsResult(null);
    const res = await apiService.sendSms(smsModal.number, smsText.trim());
    setSmsSending(false);
    if (res.success) {
      setSmsResult('sent');
      setSmsText('');
      setTimeout(() => { setSmsResult(null); setSmsModal(null); }, 1500);
    } else {
      setSmsResult('error');
    }
  }, [smsModal, smsText]);

  const filtered = entries.filter((e) => {
    if (filter === 'all') return true;
    if (filter === 'missed') return e.missed;
    return e.direction === filter;
  });

  // Group by date
  const grouped: Record<string, CallHistoryEntry[]> = {};
  for (const entry of filtered) {
    const key = formatDate(entry.timestamp);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(entry);
  }

  return (
    <div className="call-history">
      <div className="history-filters">
        {(['all', 'inbound', 'outbound', 'missed'] as FilterType[]).map((f) => (
          <button
            key={f}
            className={`filter-btn ${filter === f ? 'filter-active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="history-empty">
          <span className="history-empty-icon">📋</span>
          <p>No call history yet</p>
        </div>
      ) : (
        <div className="history-list">
          {Object.entries(grouped).map(([dateLabel, items]) => (
            <div key={dateLabel} className="history-group">
              <div className="history-date-label">{dateLabel}</div>
              {items.map((entry) => (
                <div
                  key={entry.id}
                  className={`history-entry ${entry.missed ? 'entry-missed' : ''}`}
                >
                  <div className="entry-icon">
                    {entry.direction === 'inbound' ? (
                      entry.missed ? (
                        <span className="icon-missed" title="Missed">↙</span>
                      ) : (
                        <span className="icon-inbound" title="Inbound">↙</span>
                      )
                    ) : (
                      <span className="icon-outbound" title="Outbound">↗</span>
                    )}
                  </div>
                  <div className="entry-details">
                    <span className="entry-number">{entry.remoteName ?? entry.remoteNumber}</span>
                    {entry.remoteName && (
                      <span className="entry-raw-number">{entry.remoteNumber}</span>
                    )}
                    <span className="entry-meta">
                      {formatTime(entry.timestamp)}
                      {!entry.missed && ` · ${formatDuration(entry.duration)}`}
                    </span>
                  </div>
                  <div className="entry-actions">
                    <button
                      className="entry-action-btn copy-btn"
                      onClick={() => handleCopy(entry.remoteNumber, entry.id)}
                      title="Copy number"
                    >
                      {copiedId === entry.id ? '✓' : '📋'}
                      {copiedId === entry.id && (
                        <span className="copied-tooltip">Copied!</span>
                      )}
                    </button>
                    <button
                      className="entry-action-btn sms-btn"
                      onClick={() => handleSms(entry.remoteNumber, entry.id)}
                      title="Send SMS"
                    >
                      💬
                    </button>
                    {onCall && (
                      <button
                        className="entry-action-btn call-btn"
                        onClick={() => onCall(entry.remoteNumber)}
                        title="Call back"
                      >
                        📞
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {/* SMS compose modal */}
      {smsModal && (
        <div className="sms-modal-overlay" onClick={() => setSmsModal(null)}>
          <div className="sms-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sms-modal-header">
              <span>SMS → {smsModal.number}</span>
              <button className="sms-modal-close" onClick={() => setSmsModal(null)}>✕</button>
            </div>
            {smsResult === 'sent' && <div className="sms-modal-success">✓ Message sent!</div>}
            {smsResult === 'error' && <div className="sms-modal-error">Failed to send SMS</div>}
            <textarea
              className="sms-modal-input"
              placeholder="Type your message…"
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              rows={3}
              maxLength={500}
              autoFocus
            />
            <div className="sms-modal-footer">
              <span className="sms-modal-count">{smsText.length}/500</span>
              <button
                className="sms-modal-send"
                onClick={handleSendSms}
                disabled={smsSending || !smsText.trim()}
              >
                {smsSending ? 'Sending…' : 'Send SMS'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
