// ============================================================
// App — root component with routing
// ============================================================

import { useEffect, useState, useCallback, useRef } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { PhoneProvider } from './context';
import { usePhone } from './hooks';
import {
  StatusBar,
  LoginPanel,
  Dialpad,
  CallControls,
  CallHistory,
  TabConflictDialog,
  PermissionsBanner,
  DispositionPanel,
  ToastProvider,
  CustomerInfo,
  CallNotes,
  ScheduleCallback,
  AgentStats,
} from './components';
import { sessionGuard, type TabConflictInfo } from './services/sessionGuard';
import type { CallHistoryEntry } from './types';
import {
  TenantLogin,
  AdminLayout,
  Dashboard,
  UserManagement,
  CampaignManagement,
  LeadManagement,
  QueueManagement,
  IVRMenus,
} from './pages';
import './App.css';

// ── Auth guard — redirects to /login if not authenticated ──

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#cdd6f4' }}>Loading…</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

// ── Dialer page — wraps the phone UI in PhoneProvider ──

function DialerPage() {
  return (
    <PhoneProvider>
      <ToastProvider>
        <DialerContent />
      </ToastProvider>
    </PhoneProvider>
  );
}

function DialerContent() {
  const { agentSession, agentStatus, currentCall, error, logout, makeCall } = usePhone();
  const [tabConflict, setTabConflict] = useState<TabConflictInfo | null>(null);
  const [forcedOut, setForcedOut] = useState(false);
  const [activeTab, setActiveTab] = useState<'dialpad' | 'history' | 'callbacks' | 'stats'>('dialpad');
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem('asis_call_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.map((e: any) => ({ ...e, timestamp: new Date(e.timestamp) }));
      }
    } catch { /* ignore */ }
    return [];
  });

  // Track the previous call so we can log it when it ends
  const prevCallRef = useRef(currentCall);

  useEffect(() => {
    const prev = prevCallRef.current;
    prevCallRef.current = currentCall;

    // Call just ended (prev existed, current is null)
    if (prev && !currentCall) {
      const entry: CallHistoryEntry = {
        id: prev.callId,
        direction: prev.direction === 'manual' ? 'outbound' : prev.direction,
        remoteNumber: prev.remoteNumber,
        remoteName: prev.remoteName,
        timestamp: prev.startTime ?? new Date(),
        duration: prev.duration,
        missed: prev.state === 'ringing' || prev.duration === 0,
      };
      setCallHistory((h) => {
        const updated = [entry, ...h].slice(0, 200); // keep last 200
        try {
          localStorage.setItem('asis_call_history', JSON.stringify(updated));
        } catch { /* quota */ }
        return updated;
      });
    }
  }, [currentCall]);

  // ---- Initialise session guard ----
  useEffect(() => {
    sessionGuard.init(
      // onConflict — another tab just claimed our session
      (_info) => {
        // We were overtaken → force logout this tab
        setForcedOut(true);
      },
      // onForcedLogout — the other tab told us to leave
      () => {
        setForcedOut(true);
      },
    );
    return () => sessionGuard.destroy();
  }, []);

  // Handle forced logout from another tab
  useEffect(() => {
    if (forcedOut && agentSession) {
      logout();
      setForcedOut(false);
    }
  }, [forcedOut, agentSession, logout]);

  // When session is established, claim it
  useEffect(() => {
    if (agentSession) {
      sessionGuard.claimSession(agentSession.agentId);
    } else {
      sessionGuard.releaseSession();
    }
  }, [agentSession]);

  // Handle tab conflict resolution
  const handleTakeOver = useCallback(() => {
    sessionGuard.requestTakeover();
    setTabConflict(null);
  }, []);

  const handleStayHere = useCallback(() => {
    setTabConflict(null);
  }, []);

  // Expose conflict checker for LoginPanel
  // (stored on window so LoginPanel can call it before login)
  useEffect(() => {
    (window as any).__checkTabConflict = async (): Promise<boolean> => {
      const conflict = await sessionGuard.checkForExistingSession();
      if (conflict) {
        setTabConflict(conflict);
        return true; // conflict found
      }
      return false; // no conflict
    };
    return () => { delete (window as any).__checkTabConflict; };
  }, []);

  // Not logged in → show login
  if (!agentSession) {
    return (
      <>
        {tabConflict && (
          <TabConflictDialog
            agentId={tabConflict.agentId}
            onTakeOver={handleTakeOver}
            onStayHere={handleStayHere}
          />
        )}
        <LoginPanel />
      </>
    );
  }

  return (
    <div className="app-layout">
      <StatusBar />

      <main className="app-main">
        <PermissionsBanner />
        {error && <div className="global-error">{error}</div>}

        {currentCall ? (
          <>
            <CustomerInfo />
            <CallControls />
            <CallNotes />
          </>
        ) : agentStatus === 'WRAP_UP' ? (
          <DispositionPanel />
        ) : (
          <>
            <div className="app-tabs">
              <button
                className={`tab-btn ${activeTab === 'dialpad' ? 'tab-active' : ''}`}
                onClick={() => setActiveTab('dialpad')}
              >
                Dialpad
              </button>
              <button
                className={`tab-btn ${activeTab === 'history' ? 'tab-active' : ''}`}
                onClick={() => setActiveTab('history')}
              >
                History{callHistory.length > 0 && ` (${callHistory.length})`}
              </button>
              <button
                className={`tab-btn ${activeTab === 'callbacks' ? 'tab-active' : ''}`}
                onClick={() => setActiveTab('callbacks')}
              >
                Callbacks
              </button>
              <button
                className={`tab-btn ${activeTab === 'stats' ? 'tab-active' : ''}`}
                onClick={() => setActiveTab('stats')}
              >
                Stats
              </button>
            </div>

            {activeTab === 'dialpad' ? (
              <Dialpad />
            ) : activeTab === 'history' ? (
              <CallHistory entries={callHistory} onCall={makeCall} />
            ) : activeTab === 'callbacks' ? (
              <ScheduleCallback />
            ) : (
              <AgentStats />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      {/* Public route */}
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/admin" replace /> : <TenantLogin />}
      />

      {/* Protected admin routes */}
      <Route
        path="/admin"
        element={
          <RequireAuth>
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="leads" element={<LeadManagement />} />
        <Route path="users" element={<UserManagement />} />
        <Route path="campaigns" element={<CampaignManagement />} />
        <Route path="queues" element={<QueueManagement />} />
        <Route path="ivr" element={<IVRMenus />} />
      </Route>

      {/* Dialer — also auth-guarded */}
      <Route
        path="/dialer"
        element={
          <RequireAuth>
            <DialerPage />
          </RequireAuth>
        }
      />

      {/* Catch-all redirect */}
      <Route path="*" element={<Navigate to={isAuthenticated ? '/admin' : '/login'} replace />} />
    </Routes>
  );
}
