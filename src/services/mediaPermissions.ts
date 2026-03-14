// ============================================================
// MediaPermissions — request microphone & audio permissions
// ============================================================

export type PermissionStatus = 'prompt' | 'granted' | 'denied' | 'unsupported';

export interface MediaPermissions {
  microphone: PermissionStatus;
  speaker: PermissionStatus;
}

/**
 * Request microphone permission. Returns the resulting status.
 */
export async function requestMicrophonePermission(): Promise<PermissionStatus> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Stop all tracks immediately — we just needed the permission
    stream.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch (err) {
    if (err instanceof DOMException) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        return 'denied';
      }
    }
    console.error('[MediaPermissions] Microphone request error:', err);
    return 'denied';
  }
}

/**
 * Query current microphone permission without triggering a prompt.
 */
export async function queryMicrophonePermission(): Promise<PermissionStatus> {
  try {
    if (!navigator.permissions) return 'unsupported';
    const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return result.state as PermissionStatus;
  } catch {
    return 'unsupported';
  }
}

/**
 * Check if the browser supports getUserMedia at all.
 */
export function isMediaSupported(): boolean {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}
