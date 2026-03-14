// ============================================================
// ASIS Connect UI — TypeScript type definitions
// ============================================================

// ---- Agent / Auth ----

export interface AgentCredentials {
  /** ViciDial agent user ID */
  agentId: string;
  /** Agent password */
  password: string;
  /** Campaign to log into (optional at login) */
  campaign?: string;
  /** ViciDial phone extension (e.g. "8001") */
  phone?: string;
}

export interface AgentSession {
  agentId: string;
  sessionId: string;
  campaign: string;
  /** SIP extension assigned by backend */
  sipExtension: string;
  /** SIP password */
  sipPassword: string;
  /** WebSocket URL for SIP server */
  sipWsUrl: string;
  /** SIP domain / realm */
  sipDomain: string;
}

/** Campaign info returned by /api/campaigns */
export interface CampaignInfo {
  id: string;
  name: string;
  dialMethod: string;
}

export type AgentStatus =
  | 'LOGGED_OUT'
  | 'READY'
  | 'NOT_READY'
  | 'RINGING'
  | 'BUSY'
  | 'IN_CALL'
  | 'WRAP_UP'
  | 'PAUSED'
  | 'BREAK';

// ---- Call ----

export type CallDirection = 'inbound' | 'outbound' | 'manual';

export type CallState =
  | 'idle'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'on_hold'
  | 'muted'
  | 'transferring'
  | 'conference'
  | 'ended';

export interface CallInfo {
  callId: string;
  direction: CallDirection;
  state: CallState;
  remoteNumber: string;
  remoteName?: string;
  startTime?: Date;
  /** Duration in seconds — updated while call is active */
  duration: number;
  /** Is the microphone muted? */
  isMuted: boolean;
  /** Is the call on hold? */
  isOnHold: boolean;
}

// ---- Call History ----

export interface CallHistoryEntry {
  id: string;
  direction: CallDirection;
  remoteNumber: string;
  remoteName?: string;
  timestamp: Date;
  /** Duration in seconds */
  duration: number;
  /** Was the call missed / unanswered? */
  missed: boolean;
}

// ---- Disposition ----

export interface DispositionCode {
  code: string;
  label: string;
  category?: string;
}

// ---- SIP / WebRTC Config ----

export interface SipConfig {
  wsUrl: string;
  domain: string;
  extension: string;
  password: string;
  /** Optional STUN/TURN servers */
  iceServers?: RTCIceServer[];
}

// ---- API Responses (generic wrapper) ----

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// ---- Tenant / Multi-tenancy ----

export interface TenantUser {
  id: number;
  email: string;
  full_name: string;
  role: 'agent' | 'manager' | 'admin';
  vicidial_user?: string;
  phone_extension?: string;
  status: string;
  last_login?: string;
  created_at: string;
}

export interface Tenant {
  id: number;
  slug: string;
  name: string;
  vicidial_user_group?: string;
  status: string;
  plan: string;
  max_agents: number;
  contact_email?: string;
  contact_phone?: string;
  primary_domain?: string;
  created_at: string;
}

export interface TenantAuthPayload {
  token: string;
  user: {
    id: number;
    email: string;
    full_name: string;
    role: string;
    vicidial_user?: string;
    phone_extension?: string;
  };
  tenant: {
    id: number;
    slug: string;
    name: string;
  };
}

export interface Lead {
  id: number;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone: string;
  alt_phone?: string;
  company?: string;
  title?: string;
  address?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  source?: string;
  status: string;
  assigned_to?: number;
  custom_fields?: Record<string, unknown>;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export interface LeadListResponse {
  leads: Lead[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

// ---- Phone Context State ----

export interface PhoneState {
  agentSession: AgentSession | null;
  agentStatus: AgentStatus;
  currentCall: CallInfo | null;
  sipRegistered: boolean;
  /** Connection status to asis-connect-api */
  apiConnected: boolean;
  /** Error messages surfaced to UI */
  error: string | null;
}

export type PhoneAction =
  | { type: 'SET_SESSION'; payload: AgentSession }
  | { type: 'CLEAR_SESSION' }
  | { type: 'SET_AGENT_STATUS'; payload: AgentStatus }
  | { type: 'SET_CALL'; payload: CallInfo }
  | { type: 'UPDATE_CALL'; payload: Partial<CallInfo> }
  | { type: 'CLEAR_CALL' }
  | { type: 'SET_SIP_REGISTERED'; payload: boolean }
  | { type: 'SET_API_CONNECTED'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null };
