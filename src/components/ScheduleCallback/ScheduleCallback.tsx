// ============================================================
// ScheduleCallback — schedule a callback for a phone number
// ============================================================

import { useState, useEffect } from 'react';
import { apiService } from '../../services';
import './ScheduleCallback.css';

interface ScheduleCallbackProps {
  /** Pre-fill with the remote number from the current/last call */
  defaultPhone?: string;
  onScheduled?: () => void;
}

interface CallbackEntry {
  callbackId: string;
  phoneNumber: string;
  name: string;
  callbackDate: string;
  comments: string;
  status: string;
}

export function ScheduleCallback({ defaultPhone = '', onScheduled }: ScheduleCallbackProps) {
  const [phone, setPhone] = useState(defaultPhone);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [recipientType, setRecipientType] = useState<'USERONLY' | 'ANYONE'>('USERONLY');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [callbacks, setCallbacks] = useState<CallbackEntry[]>([]);
  const [showForm, setShowForm] = useState(true);

  // Set default date/time to +1h from now
  useEffect(() => {
    const now = new Date();
    now.setHours(now.getHours() + 1);
    setDate(now.toISOString().split('T')[0]);
    setTime(now.toTimeString().slice(0, 5));
  }, []);

  // Update phone when defaultPhone changes
  useEffect(() => {
    if (defaultPhone) setPhone(defaultPhone);
  }, [defaultPhone]);

  // Fetch pending callbacks
  useEffect(() => {
    apiService.getCallbacks().then((res) => {
      if (res.success && res.data) {
        setCallbacks(res.data as CallbackEntry[]);
      }
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || !date || !time) return;

    setSubmitting(true);
    setResult(null);

    const res = await apiService.scheduleCallback({
      phoneNumber: phone,
      name,
      callbackDate: date,
      callbackTime: time,
      notes,
      recipientType,
    });

    setSubmitting(false);

    if (res.success) {
      setResult({ ok: true, msg: 'Callback scheduled successfully!' });
      setName('');
      setNotes('');
      onScheduled?.();
      // Refresh callbacks list
      apiService.getCallbacks().then((r) => {
        if (r.success && r.data) setCallbacks(r.data as CallbackEntry[]);
      });
    } else {
      setResult({ ok: false, msg: res.error ?? 'Failed to schedule callback' });
    }
  };

  return (
    <div className="schedule-callback">
      <div className="scb-header" onClick={() => setShowForm(!showForm)}>
        <span className="scb-icon">📅</span>
        <span className="scb-title">Schedule Callback</span>
        <span className={`scb-chevron ${showForm ? 'scb-expanded' : ''}`}>▸</span>
      </div>

      {showForm && (
        <form className="scb-form" onSubmit={handleSubmit}>
          <div className="scb-field">
            <label className="scb-label">Phone Number</label>
            <input
              type="tel"
              className="scb-input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 0712345678"
              required
            />
          </div>

          <div className="scb-field">
            <label className="scb-label">Name (optional)</label>
            <input
              type="text"
              className="scb-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. John Doe"
            />
          </div>

          <div className="scb-row">
            <div className="scb-field scb-flex">
              <label className="scb-label">Date</label>
              <input
                type="date"
                className="scb-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="scb-field scb-flex">
              <label className="scb-label">Time</label>
              <input
                type="time"
                className="scb-input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="scb-field">
            <label className="scb-label">Assign To</label>
            <div className="scb-radio-group">
              <label className="scb-radio">
                <input
                  type="radio"
                  name="recipient"
                  checked={recipientType === 'USERONLY'}
                  onChange={() => setRecipientType('USERONLY')}
                />
                <span>Only Me</span>
              </label>
              <label className="scb-radio">
                <input
                  type="radio"
                  name="recipient"
                  checked={recipientType === 'ANYONE'}
                  onChange={() => setRecipientType('ANYONE')}
                />
                <span>Any Agent</span>
              </label>
            </div>
          </div>

          <div className="scb-field">
            <label className="scb-label">Notes (optional)</label>
            <textarea
              className="scb-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Callback reason…"
              rows={2}
            />
          </div>

          {result && (
            <div className={`scb-result ${result.ok ? 'scb-success' : 'scb-error'}`}>
              {result.msg}
            </div>
          )}

          <button
            type="submit"
            className="scb-submit"
            disabled={!phone || !date || !time || submitting}
          >
            {submitting ? 'Scheduling…' : 'Schedule Callback'}
          </button>
        </form>
      )}

      {/* Pending callbacks list */}
      {callbacks.length > 0 && (
        <div className="scb-list">
          <h4 className="scb-list-title">Pending Callbacks</h4>
          {callbacks.map((cb) => (
            <div key={cb.callbackId} className="scb-item">
              <div className="scb-item-phone">{cb.phoneNumber}</div>
              {cb.name && <div className="scb-item-name">{cb.name}</div>}
              <div className="scb-item-date">{cb.callbackDate}</div>
              {cb.comments && <div className="scb-item-notes">{cb.comments}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
