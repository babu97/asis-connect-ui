// ============================================================
// ASIS Connect UI — Phone context (global call/agent state)
// ============================================================

import {
  createContext,
  useContext,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { PhoneState, PhoneAction } from '../types';

// ---- Initial state ----

const initialState: PhoneState = {
  agentSession: null,
  agentStatus: 'LOGGED_OUT',
  currentCall: null,
  sipRegistered: false,
  apiConnected: false,
  error: null,
};

// ---- Reducer ----

function phoneReducer(state: PhoneState, action: PhoneAction): PhoneState {
  switch (action.type) {
    case 'SET_SESSION':
      return { ...state, agentSession: action.payload, agentStatus: 'NOT_READY' };
    case 'CLEAR_SESSION':
      return { ...initialState };
    case 'SET_AGENT_STATUS':
      return { ...state, agentStatus: action.payload };
    case 'SET_CALL': {
      // Inbound ringing → RINGING; everything else → IN_CALL
      const newStatus =
        action.payload.direction === 'inbound' && action.payload.state === 'ringing'
          ? 'RINGING'
          : 'IN_CALL';
      return { ...state, currentCall: action.payload, agentStatus: newStatus };
    }
    case 'UPDATE_CALL': {
      if (!state.currentCall) return state;
      const updatedCall = { ...state.currentCall, ...action.payload };
      // Transition RINGING → IN_CALL when call becomes connected
      const updatedStatus =
        state.agentStatus === 'RINGING' && updatedCall.state === 'connected'
          ? 'IN_CALL'
          : state.agentStatus;
      return { ...state, currentCall: updatedCall, agentStatus: updatedStatus };
    }
    case 'CLEAR_CALL':
      return { ...state, currentCall: null, agentStatus: 'WRAP_UP' };
    case 'SET_SIP_REGISTERED':
      return { ...state, sipRegistered: action.payload };
    case 'SET_API_CONNECTED':
      return { ...state, apiConnected: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    default:
      return state;
  }
}

// ---- Context ----

interface PhoneContextValue {
  state: PhoneState;
  dispatch: Dispatch<PhoneAction>;
}

const PhoneContext = createContext<PhoneContextValue | null>(null);

// ---- Provider ----

export function PhoneProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(phoneReducer, initialState);

  return (
    <PhoneContext.Provider value={{ state, dispatch }}>
      {children}
    </PhoneContext.Provider>
  );
}

// ---- Hook ----

export function usePhoneContext(): PhoneContextValue {
  const ctx = useContext(PhoneContext);
  if (!ctx) {
    throw new Error('usePhoneContext must be used within a <PhoneProvider>');
  }
  return ctx;
}
