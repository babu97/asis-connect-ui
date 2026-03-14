// ============================================================
// ASIS Connect UI — Tenant/CRM API Service
//
// Handles all multi-tenant endpoints:
//   /api/tenant/*   — tenant user login, profile, user mgmt
//   /api/crm/*      — leads, notes, calls, sms
//   /api/platform/* — super-admin (not used here yet)
// ============================================================

import axios, { type AxiosInstance } from 'axios';
import { API_BASE_URL } from '../config';
import type {
  ApiResponse,
  TenantAuthPayload,
  TenantUser,
  Lead,
  LeadListResponse,
} from '../types';

const TOKEN_KEY = 'asis_tenant_token';
const USER_KEY = 'asis_tenant_user';
const TENANT_KEY = 'asis_tenant_info';

class TenantApiService {
  private client: AxiosInstance;

  constructor(baseURL: string = API_BASE_URL) {
    this.client = axios.create({
      baseURL,
      timeout: 15_000,
      headers: { 'Content-Type': 'application/json' },
    });

    // Attach JWT to every request
    this.client.interceptors.request.use((cfg) => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        cfg.headers.Authorization = `Bearer ${token}`;
      }
      // Attach tenant slug header if available
      const tenant = this.getTenant();
      if (tenant?.slug) {
        cfg.headers['X-Tenant-Slug'] = tenant.slug;
      }
      return cfg;
    });

    // Auto-clear on 401
    this.client.interceptors.response.use(
      (res) => res,
      (error) => {
        if (error?.response?.status === 401) {
          this.clearAuth();
          window.dispatchEvent(new CustomEvent('tenant-session-expired'));
        }
        return Promise.reject(error);
      },
    );
  }

  // ── Auth helpers ──────────────────────────────────────────

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  getUser(): TenantAuthPayload['user'] | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  getTenant(): TenantAuthPayload['tenant'] | null {
    try {
      const raw = localStorage.getItem(TENANT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  setAuth(payload: TenantAuthPayload) {
    localStorage.setItem(TOKEN_KEY, payload.token);
    localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
    localStorage.setItem(TENANT_KEY, JSON.stringify(payload.tenant));
  }

  clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(TENANT_KEY);
  }

  // ── Tenant Login ──────────────────────────────────────────

  async login(
    tenantSlug: string,
    email: string,
    password: string,
  ): Promise<ApiResponse<TenantAuthPayload>> {
    try {
      const { data } = await this.client.post<ApiResponse<TenantAuthPayload>>(
        '/api/tenant/login',
        { tenant_slug: tenantSlug, email, password },
      );
      if (data.success && data.data) {
        this.setAuth(data.data);
      }
      return data;
    } catch (err: any) {
      const msg = err?.response?.data?.error || String(err);
      return { success: false, error: msg };
    }
  }

  logout() {
    this.clearAuth();
  }

  // ── Profile ───────────────────────────────────────────────

  async getProfile(): Promise<ApiResponse<TenantUser>> {
    try {
      const { data } = await this.client.get<ApiResponse<TenantUser>>('/api/tenant/profile');
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  // ── User Management ───────────────────────────────────────

  async listUsers(role?: string): Promise<ApiResponse<{ users: TenantUser[]; count: number }>> {
    try {
      const params: Record<string, string> = {};
      if (role) params.role = role;
      const { data } = await this.client.get<ApiResponse<{ users: TenantUser[]; count: number }>>(
        '/api/tenant/users',
        { params },
      );
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async createUser(payload: {
    email: string;
    password: string;
    full_name: string;
    role?: string;
    vicidial_user?: string;
    phone_extension?: string;
  }): Promise<ApiResponse<TenantUser>> {
    try {
      const { data } = await this.client.post<ApiResponse<TenantUser>>(
        '/api/tenant/users',
        payload,
      );
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async updateUser(
    userId: number,
    payload: Partial<{
      email: string;
      full_name: string;
      role: string;
      vicidial_user: string;
      phone_extension: string;
      status: string;
      password: string;
    }>,
  ): Promise<ApiResponse<TenantUser>> {
    try {
      const { data } = await this.client.put<ApiResponse<TenantUser>>(
        `/api/tenant/users/${userId}`,
        payload,
      );
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async deleteUser(userId: number): Promise<ApiResponse> {
    try {
      const { data } = await this.client.delete<ApiResponse>(`/api/tenant/users/${userId}`);
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  // ── Leads / CRM ──────────────────────────────────────────

  async listLeads(params?: {
    status?: string;
    assigned_to?: number;
    search?: string;
    page?: number;
    per_page?: number;
  }): Promise<ApiResponse<LeadListResponse>> {
    try {
      const { data } = await this.client.get<ApiResponse<LeadListResponse>>('/api/crm/leads', {
        params,
      });
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async createLead(payload: Partial<Lead>): Promise<ApiResponse<Lead>> {
    try {
      const { data } = await this.client.post<ApiResponse<Lead>>('/api/crm/leads', payload);
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async updateLead(leadId: number, payload: Partial<Lead>): Promise<ApiResponse<Lead>> {
    try {
      const { data } = await this.client.put<ApiResponse<Lead>>(
        `/api/crm/leads/${leadId}`,
        payload,
      );
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async deleteLead(leadId: number): Promise<ApiResponse> {
    try {
      const { data } = await this.client.delete<ApiResponse>(`/api/crm/leads/${leadId}`);
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async importLeadsCsv(file: File, source?: string): Promise<ApiResponse> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (source) formData.append('source', source);
      const { data } = await this.client.post<ApiResponse>('/api/crm/leads/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000,
      });
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async getLeadStats(): Promise<ApiResponse<{
    total: number;
    by_status: Record<string, number>;
    by_source: Record<string, number>;
    unassigned: number;
  }>> {
    try {
      const { data } = await this.client.get<ApiResponse<any>>('/api/crm/leads/stats');
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  // ── Lead notes ────────────────────────────────────────────

  async getLeadNotes(leadId: number): Promise<ApiResponse<{ notes: any[] }>> {
    try {
      const { data } = await this.client.get<ApiResponse<{ notes: any[] }>>(
        `/api/crm/leads/${leadId}/notes`,
      );
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async addLeadNote(leadId: number, content: string): Promise<ApiResponse> {
    try {
      const { data } = await this.client.post<ApiResponse>(
        `/api/crm/leads/${leadId}/notes`,
        { content },
      );
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  // ── Campaign Management (dialing modes) ──────────────────

  async listCampaigns(): Promise<ApiResponse<{ campaigns: any[] }>> {
    try {
      const { data } = await this.client.get<ApiResponse<{ campaigns: any[] }>>('/api/tenant/campaigns');
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async createCampaign(payload: {
    name: string;
    vicidial_campaign_id?: string;
    dialing_mode?: string;
    dial_ratio?: number;
    amd_enabled?: boolean;
  }): Promise<ApiResponse<any>> {
    try {
      const { data } = await this.client.post<ApiResponse<any>>('/api/tenant/campaigns', payload);
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async setDialingMode(campaignId: number, mode: string, dialRatio?: number, amdEnabled?: boolean): Promise<ApiResponse<any>> {
    try {
      const { data } = await this.client.put<ApiResponse<any>>(
        `/api/tenant/campaigns/${campaignId}/dialing-mode`,
        { dialing_mode: mode, dial_ratio: dialRatio, amd_enabled: amdEnabled },
      );
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  async deleteCampaign(campaignId: number): Promise<ApiResponse> {
    try {
      const { data } = await this.client.delete<ApiResponse>(`/api/tenant/campaigns/${campaignId}`);
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }

  // ── Tenant info ───────────────────────────────────────────

  async getTenantInfo(): Promise<ApiResponse<any>> {
    try {
      const { data } = await this.client.get<ApiResponse<any>>('/api/tenant/info');
      return data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || String(err) };
    }
  }
}

export const tenantApi = new TenantApiService();
export default tenantApi;
