/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the asis-connect-api backend */
  readonly VITE_API_BASE_URL: string;
  /** Fallback SIP WebSocket URL (e.g. wss://pbx.example.com:8089/ws) */
  readonly VITE_SIP_WS_URL?: string;
  /** Fallback SIP domain / realm */
  readonly VITE_SIP_DOMAIN?: string;
  /** Comma-separated STUN/TURN server URLs */
  readonly VITE_ICE_SERVERS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
