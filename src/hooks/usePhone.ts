// ============================================================
// usePhone — orchestrates API + WebRTC services via context
// ============================================================

import { useCallback, useEffect, useRef } from 'react';
import { usePhoneContext } from '../context';
import { apiService, webRTCService } from '../services';
import { sessionGuard } from '../services/sessionGuard';
import { TIMER_INTERVAL, AUTO_READY_DELAY, SIP_WS_URL, SIP_DOMAIN } from '../config';
import type { AgentCredentials, AgentStatus, CallInfo } from '../types';

export function usePhone() {
  const { state, dispatch } = usePhoneContext();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const durationRef = useRef(0);
  const isOnHoldRef = useRef(false);

  // ---- Call duration timer ----

  const startTimer = useCallback(() => {
    if (timerRef.current) return;
    durationRef.current = state.currentCall?.duration ?? 0;
    timerRef.current = setInterval(() => {
      durationRef.current += 1;
      dispatch({ type: 'UPDATE_CALL', payload: { duration: durationRef.current } });
    }, TIMER_INTERVAL);
  }, [dispatch, state.currentCall?.duration]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    durationRef.current = 0;
  }, []);

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resumeTimer = useCallback(() => {
    if (timerRef.current) return; // already running
    timerRef.current = setInterval(() => {
      durationRef.current += 1;
      dispatch({ type: 'UPDATE_CALL', payload: { duration: durationRef.current } });
    }, TIMER_INTERVAL);
  }, [dispatch]);

  // Cleanup on unmount
  useEffect(() => () => stopTimer(), [stopTimer]);

  // ---- Auto-return to READY after wrap-up or login ----

  const autoReadyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Clear any pending auto-ready timer
    if (autoReadyTimerRef.current) {
      clearTimeout(autoReadyTimerRef.current);
      autoReadyTimerRef.current = null;
    }

    const goReady = async () => {
      autoReadyTimerRef.current = null;
      try {
        await apiService.setAgentStatus('READY');
      } catch {
        // best-effort
      }
      dispatch({ type: 'SET_AGENT_STATUS', payload: 'READY' });
    };

    if (state.agentStatus === 'WRAP_UP') {
      // Disposition panel handles the transition — no auto-ready
      // (fallback: auto-ready after 120s in case panel is dismissed)
      autoReadyTimerRef.current = setTimeout(goReady, 120_000);
    } else if (state.agentStatus === 'NOT_READY' && state.agentSession) {
      // After login → auto READY in AUTO_READY_DELAY (10s)
      autoReadyTimerRef.current = setTimeout(goReady, AUTO_READY_DELAY);
    }

    return () => {
      if (autoReadyTimerRef.current) {
        clearTimeout(autoReadyTimerRef.current);
        autoReadyTimerRef.current = null;
      }
    };
  }, [state.agentStatus, state.agentSession, dispatch]);

  // ---- Login / Logout ----

  const login = useCallback(
    async (creds: AgentCredentials) => {
      dispatch({ type: 'SET_ERROR', payload: null });
      const res = await apiService.login(creds);
      if (!res.success || !res.data) {
        dispatch({ type: 'SET_ERROR', payload: res.error ?? 'Login failed' });
        return false;
      }
      const session = res.data;
      dispatch({ type: 'SET_SESSION', payload: session });

      // Build SIP config — prefer values from API, fall back to .env
      const sipWsUrl = session.sipWsUrl || SIP_WS_URL;
      const sipDomain = session.sipDomain || SIP_DOMAIN;
      const sipExtension = session.sipExtension;
      const sipPassword = session.sipPassword;

      console.log('[Login] SIP config:', { sipWsUrl, sipDomain, sipExtension, hasPassword: !!sipPassword });

      // Register on the SIP server
      try {
        await webRTCService.connect(
          {
            wsUrl: sipWsUrl,
            domain: sipDomain,
            extension: sipExtension,
            password: sipPassword,
          },
          {
            onRegistered: () =>
              dispatch({ type: 'SET_SIP_REGISTERED', payload: true }),
            onUnregistered: () =>
              dispatch({ type: 'SET_SIP_REGISTERED', payload: false }),
            onRegistrationFailed: (err) =>
              dispatch({ type: 'SET_ERROR', payload: `SIP registration failed: ${err.message}` }),
            onIncomingCall: (_session, callerNumber) => {
              const call: CallInfo = {
                callId: crypto.randomUUID(),
                direction: 'inbound',
                state: 'ringing',
                remoteNumber: callerNumber,
                duration: 0,
                isMuted: false,
                isOnHold: false,
              };
              dispatch({ type: 'SET_CALL', payload: call });
            },
            onCallConnected: () => {
              dispatch({ type: 'UPDATE_CALL', payload: { state: 'connected', startTime: new Date() } });
              startTimer();
            },
            onCallEnded: () => {
              // If the call is on hold, the SIP session termination is
              // an Asterisk side-effect — keep the UI call state alive.
              if (isOnHoldRef.current) {
                console.warn('[Phone] SIP session ended while on hold — preserving call UI');
                return;
              }
              stopTimer();
              dispatch({ type: 'CLEAR_CALL' });
            },
          },
        );
      } catch (err) {
        dispatch({ type: 'SET_ERROR', payload: `WebRTC connect error: ${err}` });
      }

      dispatch({ type: 'SET_API_CONNECTED', payload: true });
      return true;
    },
    [dispatch, startTimer, stopTimer],
  );

  const logout = useCallback(async () => {
    stopTimer();
    await webRTCService.disconnect();
    await apiService.logout();
    sessionGuard.releaseSession();
    dispatch({ type: 'CLEAR_SESSION' });
  }, [dispatch, stopTimer]);

  // ---- Auto-logout on session expiry (backend restart / stale token) ----

  useEffect(() => {
    const onExpired = () => {
      stopTimer();
      webRTCService.disconnect();
      sessionGuard.releaseSession();
      dispatch({ type: 'CLEAR_SESSION' });
      dispatch({ type: 'SET_ERROR', payload: 'Session expired — please log in again.' });
    };
    window.addEventListener('session-expired', onExpired);
    return () => window.removeEventListener('session-expired', onExpired);
  }, [dispatch, stopTimer]);

  // ---- Agent status ----

  const setAgentStatus = useCallback(
    async (status: AgentStatus) => {
      const res = await apiService.setAgentStatus(status);
      if (res.success) {
        dispatch({ type: 'SET_AGENT_STATUS', payload: status });
      }
    },
    [dispatch],
  );

  // ---- Call controls ----

  const makeCall = useCallback(
    async (destination: string) => {
      dispatch({ type: 'SET_ERROR', payload: null });
      try {
        await webRTCService.makeCall(destination);
        const call: CallInfo = {
          callId: crypto.randomUUID(),
          direction: 'outbound',
          state: 'connecting',
          remoteNumber: destination,
          duration: 0,
          isMuted: false,
          isOnHold: false,
        };
        dispatch({ type: 'SET_CALL', payload: call });
        // Also notify the API so ViciDial knows
        await apiService.originateCall(destination);
      } catch (err) {
        dispatch({ type: 'SET_ERROR', payload: `Call failed: ${err}` });
      }
    },
    [dispatch],
  );

  const answerCall = useCallback(async () => {
    try {
      await webRTCService.answerCall();
      dispatch({ type: 'UPDATE_CALL', payload: { state: 'connected', startTime: new Date() } });
      startTimer();
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: `Answer failed: ${err}` });
    }
  }, [dispatch, startTimer]);

  const hangup = useCallback(() => {
    stopTimer();
    isOnHoldRef.current = false;
    webRTCService.hangup();
    if (state.currentCall) {
      apiService.hangup(state.currentCall.callId, durationRef.current).catch(() => {});
    }
    dispatch({ type: 'CLEAR_CALL' });
  }, [dispatch, state.currentCall, stopTimer]);

  const toggleMute = useCallback(() => {
    const muted = webRTCService.toggleMute();
    dispatch({ type: 'UPDATE_CALL', payload: { isMuted: muted } });
  }, [dispatch]);

  const toggleHold = useCallback(async () => {
    if (!state.currentCall) return;
    try {
      if (state.currentCall.isOnHold) {
        // Server-side unhold via AMI (unmute customer channel)
        try {
          await apiService.unhold(state.currentCall.callId);
        } catch (err) {
          console.warn('[Hold] Backend unhold failed (using local only):', err);
        }
        await webRTCService.unhold();
        isOnHoldRef.current = false;
        dispatch({ type: 'UPDATE_CALL', payload: { isOnHold: false, state: 'connected' } });
        resumeTimer();
      } else {
        // Server-side hold via AMI (mute customer channel)
        try {
          await apiService.hold(state.currentCall.callId);
        } catch (err) {
          console.warn('[Hold] Backend hold failed (using local only):', err);
        }
        await webRTCService.hold();
        isOnHoldRef.current = true;
        dispatch({ type: 'UPDATE_CALL', payload: { isOnHold: true, state: 'on_hold' } });
        pauseTimer();
      }
    } catch (err) {
      console.error('[Hold] Failed:', err);
      dispatch({ type: 'SET_ERROR', payload: `Hold failed: ${err}` });
    }
  }, [dispatch, state.currentCall, pauseTimer, resumeTimer]);

  const transfer = useCallback(
    async (destination: string) => {
      if (!state.currentCall) return;
      dispatch({ type: 'UPDATE_CALL', payload: { state: 'transferring' } });
      try {
        await webRTCService.transfer(destination);
        await apiService.transfer(state.currentCall.callId, destination);
        dispatch({ type: 'CLEAR_CALL' });
      } catch (err) {
        dispatch({ type: 'SET_ERROR', payload: `Transfer failed: ${err}` });
      }
    },
    [dispatch, state.currentCall],
  );

  const sendDtmf = useCallback((tone: string) => {
    webRTCService.sendDtmf(tone);
  }, []);

  return {
    ...state,
    login,
    logout,
    setAgentStatus,
    makeCall,
    answerCall,
    hangup,
    toggleMute,
    toggleHold,
    transfer,
    sendDtmf,
  };
}
