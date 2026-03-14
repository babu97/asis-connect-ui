// ============================================================
// CallControls — in-call action buttons
// ============================================================

import { useState } from 'react';
import { usePhone } from '../../hooks';
import { apiService } from '../../services';
import './CallControls.css';

export function CallControls() {
  const { currentCall, hangup, toggleMute, toggleHold, transfer, answerCall } =
    usePhone();
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferDest, setTransferDest] = useState('');
  const [showSms, setShowSms] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [smsSending, setSmsSending] = useState(false);
  const [smsResult, setSmsResult] = useState<'sent' | 'error' | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingLoading, setRecordingLoading] = useState(false);

  if (!currentCall) return null;

  const handleTransfer = () => {
    if (transferDest.trim()) {
      transfer(transferDest.trim());
      setTransferDest('');
      setShowTransfer(false);
    }
  };

  const handleToggleRecording = async () => {
    setRecordingLoading(true);
    if (isRecording) {
      await apiService.stopRecording();
      setIsRecording(false);
    } else {
      await apiService.startRecording();
      setIsRecording(true);
    }
    setRecordingLoading(false);
  };

  const handleSendSms = async () => {
    if (!smsText.trim() || !currentCall) return;
    setSmsSending(true);
    setSmsResult(null);
    const res = await apiService.sendSms(currentCall.remoteNumber, smsText.trim());
    setSmsSending(false);
    if (res.success) {
      setSmsResult('sent');
      setSmsText('');
      setTimeout(() => { setSmsResult(null); setShowSms(false); }, 1500);
    } else {
      setSmsResult('error');
    }
  };

  // Format duration as mm:ss
  const mins = String(Math.floor(currentCall.duration / 60)).padStart(2, '0');
  const secs = String(currentCall.duration % 60).padStart(2, '0');

  return (
    <div className="call-controls">
      <div className="call-info">
        <span className="call-direction">{currentCall.direction.toUpperCase()}</span>
        <span className="call-number">{currentCall.remoteName ?? currentCall.remoteNumber}</span>
        <span className="call-state">{currentCall.state.replace('_', ' ')}</span>
        <span className="call-timer">{mins}:{secs}</span>
      </div>

      <div className="call-buttons">
        {currentCall.state === 'ringing' && currentCall.direction === 'inbound' && (
          <button className="btn btn-answer" onClick={answerCall}>
            Answer
          </button>
        )}

        {(currentCall.state === 'connected' || currentCall.state === 'on_hold') && (
          <>
            <button
              className={`btn ${currentCall.isMuted ? 'btn-active' : ''}`}
              onClick={toggleMute}
              disabled={currentCall.isOnHold}
            >
              {currentCall.isMuted ? 'Unmute' : 'Mute'}
            </button>
            <button
              className={`btn ${currentCall.isOnHold ? 'btn-active' : ''}`}
              onClick={toggleHold}
            >
              {currentCall.isOnHold ? 'Unhold' : 'Hold'}
            </button>
            <button className="btn" onClick={() => setShowTransfer(!showTransfer)}>
              Transfer
            </button>
            <button
              className={`btn ${showSms ? 'btn-active' : ''}`}
              onClick={() => { setShowSms(!showSms); setShowTransfer(false); }}
            >
              SMS
            </button>
            <button
              className={`btn ${isRecording ? 'btn-recording' : ''}`}
              onClick={handleToggleRecording}
              disabled={recordingLoading || currentCall.isOnHold}
              title={isRecording ? 'Stop recording' : 'Start recording'}
            >
              {recordingLoading ? '…' : isRecording ? '⏹ Recording' : '⏺ Record'}
            </button>
          </>
        )}

        <button className="btn btn-hangup" onClick={hangup}>
          Hangup
        </button>
      </div>

      {showTransfer && (
        <div className="transfer-bar">
          <input
            type="text"
            placeholder="Transfer to…"
            value={transferDest}
            onChange={(e) => setTransferDest(e.target.value)}
          />
          <button className="btn" onClick={handleTransfer} disabled={!transferDest.trim()}>
            Send
          </button>
        </div>
      )}

      {showSms && (
        <div className="sms-bar">
          <div className="sms-bar-header">
            <span className="sms-bar-to">SMS → {currentCall.remoteNumber}</span>
            {smsResult === 'sent' && <span className="sms-sent-badge">✓ Sent!</span>}
            {smsResult === 'error' && <span className="sms-error-badge">Failed</span>}
          </div>
          <textarea
            className="sms-textarea"
            placeholder="Type your message…"
            value={smsText}
            onChange={(e) => setSmsText(e.target.value)}
            rows={3}
            maxLength={500}
          />
          <div className="sms-bar-footer">
            <span className="sms-char-count">{smsText.length}/500</span>
            <button
              className="btn btn-sms-send"
              onClick={handleSendSms}
              disabled={smsSending || !smsText.trim()}
            >
              {smsSending ? 'Sending…' : 'Send SMS'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
