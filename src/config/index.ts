// ============================================================
// ASIS Connect UI — Application configuration
// ============================================================

/** Base URL of the asis-connect-api backend */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5001';

/** Fallback SIP WebSocket URL (used when the API doesn't return one) */
export const SIP_WS_URL = import.meta.env.VITE_SIP_WS_URL ?? '';

/** Fallback SIP domain (used when the API doesn't return one) */
export const SIP_DOMAIN = import.meta.env.VITE_SIP_DOMAIN ?? '';

/** ICE servers — parsed from comma-separated env var */
function parseIceServers(): RTCIceServer[] {
  const raw = import.meta.env.VITE_ICE_SERVERS;
  if (raw) {
    return raw.split(',').map((url: string) => ({ urls: url.trim() }));
  }
  return [{ urls: 'stun:stun.l.google.com:19302' }];
}

export const DEFAULT_ICE_SERVERS: RTCIceServer[] = parseIceServers();

/** How often (ms) we poll the API for agent/campaign status updates */
export const STATUS_POLL_INTERVAL = 5_000;

/** Max call duration timer tick interval (ms) */
export const TIMER_INTERVAL = 1_000;

/** Wrap-up duration (ms) before agent auto-returns to READY */
export const WRAP_UP_DURATION = 4_000;

/** Delay (ms) after login before auto-setting agent to READY */
export const AUTO_READY_DELAY = 10_000;
