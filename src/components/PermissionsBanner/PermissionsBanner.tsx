// ============================================================
// PermissionsBanner — prompt user to grant microphone access
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import {
  requestMicrophonePermission,
  queryMicrophonePermission,
  isMediaSupported,
  type PermissionStatus,
} from '../../services/mediaPermissions';
import './PermissionsBanner.css';

export function PermissionsBanner() {
  const [micStatus, setMicStatus] = useState<PermissionStatus>('prompt');
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!isMediaSupported()) {
      setMicStatus('unsupported');
      return;
    }
    queryMicrophonePermission().then(setMicStatus);
  }, []);

  const handleGrantMic = useCallback(async () => {
    const result = await requestMicrophonePermission();
    setMicStatus(result);
  }, []);

  // Don't show if already granted, dismissed, or unsupported
  if (micStatus === 'granted' || dismissed) return null;

  if (micStatus === 'unsupported') {
    return (
      <div className="permissions-banner permissions-error">
        <span className="permissions-icon">&#128266;</span>
        <span>Your browser does not support microphone access. WebRTC calls will not work.</span>
      </div>
    );
  }

  if (micStatus === 'denied') {
    return (
      <div className="permissions-banner permissions-error">
        <span className="permissions-icon">&#128263;</span>
        <div className="permissions-text">
          <strong>Microphone access blocked</strong>
          <span>
            WebRTC calls require microphone access. Please click the lock/site icon
            in your browser's address bar, enable Microphone, then reload.
          </span>
        </div>
        <button className="permissions-dismiss" onClick={() => setDismissed(true)}>
          &#10005;
        </button>
      </div>
    );
  }

  // prompt state — ask user to allow
  return (
    <div className="permissions-banner permissions-prompt">
      <span className="permissions-icon">&#127908;</span>
      <div className="permissions-text">
        <strong>Microphone permission required</strong>
        <span>To make and receive calls, your browser needs microphone access.</span>
      </div>
      <button className="permissions-btn" onClick={handleGrantMic}>
        Allow Microphone
      </button>
      <button className="permissions-dismiss" onClick={() => setDismissed(true)}>
        &#10005;
      </button>
    </div>
  );
}
