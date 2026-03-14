// ============================================================
// AuthContext — tenant user authentication state
// ============================================================

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { tenantApi } from '../services/tenantApiService';
import type { TenantAuthPayload } from '../types';

interface AuthState {
  isAuthenticated: boolean;
  user: TenantAuthPayload['user'] | null;
  tenant: TenantAuthPayload['tenant'] | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (tenantSlug: string, email: string, password: string) => Promise<string | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({
    isAuthenticated: tenantApi.isAuthenticated(),
    user: tenantApi.getUser(),
    tenant: tenantApi.getTenant(),
    loading: false,
  }));

  // Listen for session expiry
  useEffect(() => {
    const handler = () => {
      setState({ isAuthenticated: false, user: null, tenant: null, loading: false });
    };
    window.addEventListener('tenant-session-expired', handler);
    return () => window.removeEventListener('tenant-session-expired', handler);
  }, []);

  const login = useCallback(async (tenantSlug: string, email: string, password: string) => {
    setState((s) => ({ ...s, loading: true }));
    const res = await tenantApi.login(tenantSlug, email, password);
    if (res.success && res.data) {
      setState({
        isAuthenticated: true,
        user: res.data.user,
        tenant: res.data.tenant,
        loading: false,
      });
      return null; // no error
    }
    setState((s) => ({ ...s, loading: false }));
    return res.error ?? 'Login failed';
  }, []);

  const logout = useCallback(() => {
    tenantApi.logout();
    setState({ isAuthenticated: false, user: null, tenant: null, loading: false });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
