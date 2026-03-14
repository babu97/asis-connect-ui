// ============================================================
// ASIS Connect — API Contract
// ============================================================
//
// This file documents every endpoint that asis-connect-api
// must implement for the UI to function.  The UI sends all
// requests with:
//
//   Content-Type: application/json
//   X-Session-Id: <sessionId>        (after login)
//
// Every response follows this envelope:
//
//   { "success": boolean, "data"?: T, "error"?: string }
//
// ============================================================

// ────────────────────────────────────────────────────────────
// 1.  POST /api/agent/login
// ────────────────────────────────────────────────────────────
//
// Authenticates the agent against ViciDial and returns SIP
// credentials so the browser can register via WebRTC.
//
// Request body:
//   {
//     "agentId":  string,     // ViciDial agent user
//     "password": string,     // ViciDial agent pass
//     "campaign": string?     // optional campaign to join
//   }
//
// Response  (200):
//   {
//     "success": true,
//     "data": {
//       "agentId":      string,
//       "sessionId":    string,   // opaque session token
//       "campaign":     string,   // resolved campaign name
//       "sipExtension": string,   // e.g. "8001"
//       "sipPassword":  string,   // SIP auth password
//       "sipWsUrl":     string,   // e.g. "wss://pbx.example.com:8089/ws"
//       "sipDomain":    string    // e.g. "pbx.example.com"
//     }
//   }
//
// Error (401 / 500):
//   { "success": false, "error": "Invalid credentials" }

export interface LoginRequest {
  agentId: string;
  password: string;
  campaign?: string;
}

export interface LoginResponse {
  agentId: string;
  sessionId: string;
  campaign: string;
  sipExtension: string;
  sipPassword: string;
  sipWsUrl: string;
  sipDomain: string;
}

// ────────────────────────────────────────────────────────────
// 2.  POST /api/agent/logout
// ────────────────────────────────────────────────────────────
//
// Logs the agent out of ViciDial and invalidates the session.
//
// Headers:  X-Session-Id
// Body:     (empty)
//
// Response (200):
//   { "success": true }

// ────────────────────────────────────────────────────────────
// 3.  GET /api/agent/status
// ────────────────────────────────────────────────────────────
//
// Returns the agent's current status in ViciDial.
//
// Headers:  X-Session-Id
//
// Response (200):
//   {
//     "success": true,
//     "data": {
//       "status": "READY" | "NOT_READY" | "IN_CALL" | "WRAP_UP" | "PAUSED" | "LOGGED_OUT"
//     }
//   }

export type AgentStatusValue =
  | 'READY'
  | 'NOT_READY'
  | 'IN_CALL'
  | 'WRAP_UP'
  | 'PAUSED'
  | 'LOGGED_OUT';

// ────────────────────────────────────────────────────────────
// 4.  POST /api/agent/status
// ────────────────────────────────────────────────────────────
//
// Sets the agent's status in ViciDial (ready, paused, etc.).
//
// Headers:  X-Session-Id
// Body:
//   { "status": "READY" | "NOT_READY" | "PAUSED" }
//
// Response (200):
//   { "success": true }

export interface SetStatusRequest {
  status: AgentStatusValue;
}

// ────────────────────────────────────────────────────────────
// 5.  POST /api/call/originate
// ────────────────────────────────────────────────────────────
//
// Tells ViciDial to originate an outbound call through the
// dialer.  The actual WebRTC media is set up by SIP.js in
// the browser; this call just notifies ViciDial's backend
// so it can track the call and CDR.
//
// Headers:  X-Session-Id
// Body:
//   { "phoneNumber": string }
//
// Response (200):
//   {
//     "success": true,
//     "data": { "callId": string }
//   }

export interface OriginateRequest {
  phoneNumber: string;
}

export interface OriginateResponse {
  callId: string;
}

// ────────────────────────────────────────────────────────────
// 6.  POST /api/call/hangup
// ────────────────────────────────────────────────────────────
//
// Tells ViciDial to hang up / dispose the call on its side.
//
// Headers:  X-Session-Id
// Body:
//   { "callId": string }
//
// Response (200):
//   { "success": true }

export interface HangupRequest {
  callId: string;
}

// ────────────────────────────────────────────────────────────
// 7.  POST /api/call/hold
// ────────────────────────────────────────────────────────────
//
// Puts the call on hold in ViciDial.
//
// Headers:  X-Session-Id
// Body:
//   { "callId": string }
//
// Response (200):
//   { "success": true }

export interface HoldRequest {
  callId: string;
}

// ────────────────────────────────────────────────────────────
// 8.  POST /api/call/unhold
// ────────────────────────────────────────────────────────────
//
// Takes the call off hold in ViciDial.
//
// Headers:  X-Session-Id
// Body:
//   { "callId": string }
//
// Response (200):
//   { "success": true }

export interface UnholdRequest {
  callId: string;
}

// ────────────────────────────────────────────────────────────
// 9.  POST /api/call/transfer
// ────────────────────────────────────────────────────────────
//
// Blind-transfers the active call to another extension or
// phone number via ViciDial.
//
// Headers:  X-Session-Id
// Body:
//   { "callId": string, "destination": string }
//
// Response (200):
//   { "success": true }

export interface TransferRequest {
  callId: string;
  destination: string;
}

// ────────────────────────────────────────────────────────────
// 10.  GET /api/dispositions
// ────────────────────────────────────────────────────────────
//
// Returns the list of available disposition codes for the
// current campaign.
//
// Headers:  X-Session-Id
//
// Response (200):
//   {
//     "success": true,
//     "data": [
//       { "code": "SALE",  "label": "Sale",       "category": "positive" },
//       { "code": "NI",    "label": "Not Interested", "category": "negative" },
//       ...
//     ]
//   }

export interface DispositionCode {
  code: string;
  label: string;
  category?: string;
}

// ────────────────────────────────────────────────────────────
// 11.  POST /api/call/disposition
// ────────────────────────────────────────────────────────────
//
// Submits a disposition code for a completed call.
//
// Headers:  X-Session-Id
// Body:
//   { "callId": string, "dispositionCode": string }
//
// Response (200):
//   { "success": true }

export interface DispositionRequest {
  callId: string;
  dispositionCode: string;
}

// ────────────────────────────────────────────────────────────
// 12.  GET /api/health
// ────────────────────────────────────────────────────────────
//
// Simple health-check / connectivity probe. No auth required.
//
// Response (200):
//   { "success": true }
//   or any 2xx status

// ============================================================
// Generic response envelope used by ALL endpoints:
// ============================================================

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
