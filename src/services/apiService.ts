// ============================================================
// ASIS Connect UI — API service (asis-connect-api client)
// ============================================================

import axios, { type AxiosInstance } from 'axios';
import { API_BASE_URL } from '../config';
import type {
  AgentCredentials,
  AgentSession,
  AgentStatus,
  ApiResponse,
  CampaignInfo,
  DispositionCode,
} from '../types';

class ApiService {
  private client: AxiosInstance;
  private sessionId: string | null = null;

  constructor(baseURL: string = API_BASE_URL) {
    this.client = axios.create({
      baseURL,
      timeout: 10_000,
      headers: { 'Content-Type': 'application/json' },
    });

    // Attach session header to every request once authenticated
    this.client.interceptors.request.use((config) => {
      if (this.sessionId) {
        config.headers['X-Session-Id'] = this.sessionId;
      }
      return config;
    });

    // Auto-clear session on 401 — backend restart or expired session
    this.client.interceptors.response.use(
      (res) => res,
      (error) => {
        if (error?.response?.status === 401 && this.sessionId) {
          this.sessionId = null;
          window.dispatchEvent(new CustomEvent('session-expired'));
        }
        return Promise.reject(error);
      },
    );
  }

  // ---- Auth / Session ----

  // ---- Campaigns (pre-login) ----

  async fetchCampaigns(agentId: string): Promise<ApiResponse<{ campaigns: CampaignInfo[] }>> {
    try {
      const { data } = await this.client.post<ApiResponse<{ campaigns: CampaignInfo[] }>>(
        '/api/campaigns',
        { agentId },
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async login(credentials: AgentCredentials): Promise<ApiResponse<AgentSession>> {
    try {
      const { data } = await this.client.post<ApiResponse<AgentSession>>(
        '/api/agent/login',
        credentials,
        { timeout: 30_000 },  // login may retry stale ViciDial sessions
      );
      if (data.success && data.data) {
        this.sessionId = data.data.sessionId;
      }
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async logout(): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>('/api/agent/logout');
      this.sessionId = null;
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Agent Status ----

  async setAgentStatus(status: AgentStatus): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>(
        '/api/agent/status',
        { status },
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async getAgentStatus(): Promise<ApiResponse<{ status: AgentStatus }>> {
    try {
      const { data } = await this.client.get<ApiResponse<{ status: AgentStatus }>>(
        '/api/agent/status',
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Calls ----

  async originateCall(phoneNumber: string): Promise<ApiResponse<{ callId: string }>> {
    try {
      const { data } = await this.client.post<ApiResponse<{ callId: string }>>(
        '/api/call/originate',
        { phoneNumber },
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async hangup(callId: string, duration?: number): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>('/api/call/hangup', {
        callId,
        duration: duration ?? 0,
      });
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async hold(callId: string): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>('/api/call/hold', {
        callId,
      });
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async unhold(callId: string): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>('/api/call/unhold', {
        callId,
      });
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async transfer(callId: string, destination: string): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>('/api/call/transfer', {
        callId,
        destination,
      });
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Disposition ----

  async getDispositions(): Promise<ApiResponse<DispositionCode[]>> {
    try {
      const { data } = await this.client.get<ApiResponse<DispositionCode[]>>(
        '/api/dispositions',
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async submitDisposition(
    callId: string,
    dispositionCode: string,
  ): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>(
        '/api/call/disposition',
        { callId, dispositionCode },
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Call Notes ----

  async submitCallNotes(callId: string, notes: string): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>(
        '/api/call/notes',
        { callId, notes },
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Lead / Customer Info ----

  async getLeadInfo(phoneNumber: string): Promise<ApiResponse<any>> {
    try {
      const { data } = await this.client.get<ApiResponse<any>>(
        '/api/call/lead-info',
        { params: { phone: phoneNumber } },
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Scheduled Callbacks ----

  async scheduleCallback(payload: {
    phoneNumber: string;
    name?: string;
    callbackDate: string;
    callbackTime: string;
    notes?: string;
    recipientType: 'USERONLY' | 'ANYONE';
  }): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>(
        '/api/call/callback',
        payload,
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async getCallbacks(): Promise<ApiResponse<any[]>> {
    try {
      const { data } = await this.client.get<ApiResponse<any[]>>(
        '/api/agent/callbacks',
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Agent Stats ----

  async getAgentStats(): Promise<ApiResponse<any>> {
    try {
      const { data } = await this.client.get<ApiResponse<any>>(
        '/api/agent/stats',
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- SMS ----

  async sendSms(to: string, message: string): Promise<ApiResponse<{ sent: boolean }>> {
    try {
      const { data } = await this.client.post<ApiResponse<{ sent: boolean }>>(
        '/api/sms/send',
        { to, message },
      );
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Recording ----

  async startRecording(): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>('/api/call/recording', { action: 'START' });
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async stopRecording(): Promise<ApiResponse<{ filename: string }>> {
    try {
      const { data } = await this.client.post<ApiResponse<{ filename: string }>>('/api/call/recording', { action: 'STOP' });
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  async getRecordingStatus(): Promise<ApiResponse<{ recording: boolean }>> {
    try {
      const { data } = await this.client.get<ApiResponse<{ recording: boolean }>>('/api/call/recording/status');
      return data;
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ---- Health ----

  async ping(): Promise<boolean> {
    try {
      await this.client.get('/api/health');
      return true;
    } catch {
      return false;
    }
  }
}

/** Singleton API service instance */
export const apiService = new ApiService();
export default apiService;
