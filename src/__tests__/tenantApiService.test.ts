/**
 * Tests for TenantApiService
 *
 * Covers: auth helpers (localStorage), login flow, error handling.
 * Network calls are intercepted via vi.spyOn on the axios instance.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import axios from 'axios';

// Mock axios.create so we can control responses
vi.mock('axios', async () => {
  const actual = await vi.importActual<typeof import('axios')>('axios');
  return {
    ...actual,
    default: {
      ...actual.default,
      create: vi.fn(() => ({
        post: vi.fn(),
        get: vi.fn(),
        put: vi.fn(),
        delete: vi.fn(),
        interceptors: {
          request: { use: vi.fn() },
          response: { use: vi.fn() },
        },
      })),
    },
  };
});

// ── localStorage helpers ──────────────────────────────────────

describe('TenantApiService — localStorage auth helpers', () => {
  let TenantApiService: any;
  let svc: any;

  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();
    // Re-import after clearing to get a fresh instance
    const mod = await import('../services/tenantApiService');
    svc = mod.tenantApi;
  });

  it('getToken returns null when nothing stored', () => {
    localStorage.clear();
    expect(svc.getToken()).toBeNull();
  });

  it('getUser returns null when nothing stored', () => {
    localStorage.clear();
    expect(svc.getUser()).toBeNull();
  });

  it('getTenant returns null when nothing stored', () => {
    localStorage.clear();
    expect(svc.getTenant()).toBeNull();
  });

  it('isAuthenticated returns false when no token', () => {
    localStorage.clear();
    expect(svc.isAuthenticated()).toBe(false);
  });

  it('isAuthenticated returns true after setAuth', () => {
    svc.setAuth({
      token: 'test-jwt-token',
      user: { id: 1, email: 'a@b.com', full_name: 'A B', role: 'agent' },
      tenant: { id: 1, slug: 'acme', name: 'Acme Corp' },
    });
    expect(svc.isAuthenticated()).toBe(true);
  });

  it('setAuth stores token, user, and tenant', () => {
    const payload = {
      token: 'my-token',
      user: { id: 1, email: 'agent@acme.com', full_name: 'Agent One', role: 'agent' },
      tenant: { id: 1, slug: 'acme', name: 'Acme Corp' },
    };
    svc.setAuth(payload);
    expect(svc.getToken()).toBe('my-token');
    expect(svc.getUser()?.email).toBe('agent@acme.com');
    expect(svc.getTenant()?.slug).toBe('acme');
  });

  it('clearAuth removes all stored data', () => {
    svc.setAuth({
      token: 'tok',
      user: { id: 1, email: 'x@y.com', full_name: 'X', role: 'agent' },
      tenant: { id: 1, slug: 'slug', name: 'Name' },
    });
    svc.clearAuth();
    expect(svc.getToken()).toBeNull();
    expect(svc.getUser()).toBeNull();
    expect(svc.getTenant()).toBeNull();
    expect(svc.isAuthenticated()).toBe(false);
  });

  it('logout clears auth', () => {
    svc.setAuth({
      token: 'tok',
      user: { id: 1, email: 'x@y.com', full_name: 'X', role: 'agent' },
      tenant: { id: 1, slug: 'slug', name: 'Name' },
    });
    svc.logout();
    expect(svc.isAuthenticated()).toBe(false);
  });

  it('getUser handles corrupt JSON gracefully', () => {
    localStorage.setItem('asis_tenant_user', 'not-valid-json{{{');
    expect(svc.getUser()).toBeNull();
  });

  it('getTenant handles corrupt JSON gracefully', () => {
    localStorage.setItem('asis_tenant_info', '{{broken}}');
    expect(svc.getTenant()).toBeNull();
  });
});


// ── login method ──────────────────────────────────────────────

describe('TenantApiService — login', () => {
  let svc: any;
  let mockPost: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();

    mockPost = vi.fn();

    vi.doMock('axios', () => ({
      default: {
        create: vi.fn(() => ({
          post: mockPost,
          get: vi.fn(),
          put: vi.fn(),
          delete: vi.fn(),
          interceptors: {
            request: { use: vi.fn() },
            response: { use: vi.fn() },
          },
        })),
      },
    }));

    const mod = await import('../services/tenantApiService');
    svc = mod.tenantApi;
  });

  it('successful login returns data and sets auth', async () => {
    const mockPayload = {
      token: 'jwt-tok',
      user: { id: 1, email: 'agent@acme.com', full_name: 'Agent', role: 'agent' },
      tenant: { id: 1, slug: 'acme', name: 'Acme' },
    };
    mockPost.mockResolvedValue({ data: { success: true, data: mockPayload } });

    const result = await svc.login('acme', 'agent@acme.com', 'password');
    expect(result.success).toBe(true);
    expect(result.data).toEqual(mockPayload);
  });

  it('failed login returns error object', async () => {
    mockPost.mockRejectedValue({
      response: { data: { error: 'Invalid credentials' } },
    });

    const result = await svc.login('acme', 'bad@acme.com', 'wrong');
    expect(result.success).toBe(false);
    expect(result.error).toBe('Invalid credentials');
  });

  it('network error returns error string', async () => {
    mockPost.mockRejectedValue(new Error('Network Error'));

    const result = await svc.login('acme', 'agent@acme.com', 'pass');
    expect(result.success).toBe(false);
    expect(result.error).toContain('Network Error');
  });
});


// ── other API methods error handling ─────────────────────────

describe('TenantApiService — API method error handling', () => {
  let svc: any;
  let mockClient: any;

  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();

    mockClient = {
      post: vi.fn(),
      get: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    };

    vi.doMock('axios', () => ({
      default: { create: vi.fn(() => mockClient) },
    }));

    const mod = await import('../services/tenantApiService');
    svc = mod.tenantApi;
  });

  it('getProfile returns error on failure', async () => {
    mockClient.get.mockRejectedValue({ response: { data: { error: 'Unauthorized' } } });
    const result = await svc.getProfile();
    expect(result.success).toBe(false);
    expect(result.error).toBe('Unauthorized');
  });

  it('listUsers returns data on success', async () => {
    const users = [{ id: 1, email: 'a@b.com' }];
    mockClient.get.mockResolvedValue({ data: { success: true, data: { users, count: 1 } } });
    const result = await svc.listUsers();
    expect(result.success).toBe(true);
    expect(result.data?.users).toHaveLength(1);
  });

  it('createUser returns error on failure', async () => {
    mockClient.post.mockRejectedValue({ response: { data: { error: 'Email exists' } } });
    const result = await svc.createUser({
      email: 'dup@acme.com', password: 'pass', full_name: 'Dup'
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('Email exists');
  });

  it('updateUser calls PUT with correct URL', async () => {
    mockClient.put.mockResolvedValue({ data: { success: true, data: { id: 5 } } });
    await svc.updateUser(5, { full_name: 'Updated Name' });
    expect(mockClient.put).toHaveBeenCalledWith(
      '/api/tenant/users/5',
      { full_name: 'Updated Name' }
    );
  });

  it('deleteUser calls DELETE with correct URL', async () => {
    mockClient.delete.mockResolvedValue({ data: { success: true } });
    await svc.deleteUser(7);
    expect(mockClient.delete).toHaveBeenCalledWith('/api/tenant/users/7');
  });

  it('listLeads passes params to get', async () => {
    mockClient.get.mockResolvedValue({ data: { success: true, data: { leads: [] } } });
    await svc.listLeads({ status: 'NEW', page: 2 });
    expect(mockClient.get).toHaveBeenCalledWith('/api/crm/leads', {
      params: { status: 'NEW', page: 2 },
    });
  });

  it('createLead posts to correct endpoint', async () => {
    const lead = { phone: '0712345678', first_name: 'John' };
    mockClient.post.mockResolvedValue({ data: { success: true, data: { id: 1, ...lead } } });
    const result = await svc.createLead(lead);
    expect(result.success).toBe(true);
    expect(mockClient.post).toHaveBeenCalledWith('/api/crm/leads', lead);
  });

  it('updateLead calls PUT with id', async () => {
    mockClient.put.mockResolvedValue({ data: { success: true, data: {} } });
    await svc.updateLead(3, { status: 'contacted' });
    expect(mockClient.put).toHaveBeenCalledWith('/api/crm/leads/3', { status: 'contacted' });
  });

  it('deleteLead calls DELETE with id', async () => {
    mockClient.delete.mockResolvedValue({ data: { success: true } });
    await svc.deleteLead(8);
    expect(mockClient.delete).toHaveBeenCalledWith('/api/crm/leads/8');
  });

  it('getLeadNotes calls correct endpoint', async () => {
    mockClient.get.mockResolvedValue({ data: { success: true, data: { notes: [] } } });
    await svc.getLeadNotes(12);
    expect(mockClient.get).toHaveBeenCalledWith('/api/crm/leads/12/notes');
  });

  it('addLeadNote posts to correct endpoint', async () => {
    mockClient.post.mockResolvedValue({ data: { success: true } });
    await svc.addLeadNote(12, 'Great lead');
    expect(mockClient.post).toHaveBeenCalledWith(
      '/api/crm/leads/12/notes',
      { content: 'Great lead' }
    );
  });
});
