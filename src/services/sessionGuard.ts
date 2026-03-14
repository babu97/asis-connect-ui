// ============================================================
// SessionGuard — single-tab session enforcement via BroadcastChannel
//
// Uses BroadcastChannel to detect other tabs with an active session.
// Only one tab at a time may hold the agent session.
// ============================================================

const CHANNEL_NAME = 'asis-connect-session';
const STORAGE_KEY = 'asis-connect-active-tab';
const HEARTBEAT_MS = 2_000;

export type TabConflictInfo = {
  /** The tab ID that already holds the session */
  existingTabId: string;
  /** Agent logged in on the other tab */
  agentId: string;
};

type SessionMessage =
  | { type: 'SESSION_CLAIM'; tabId: string; agentId: string }
  | { type: 'SESSION_PING'; tabId: string }
  | { type: 'SESSION_PONG'; tabId: string; agentId: string }
  | { type: 'SESSION_TAKEOVER'; tabId: string }
  | { type: 'SESSION_RELEASE'; tabId: string };

type ConflictCallback = (info: TabConflictInfo) => void;
type ForcedLogoutCallback = () => void;

class SessionGuard {
  private channel: BroadcastChannel | null = null;
  private tabId: string;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private _agentId: string | null = null;
  private _onConflict: ConflictCallback | null = null;
  private _onForcedLogout: ForcedLogoutCallback | null = null;

  constructor() {
    this.tabId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Initialise broadcast channel and listen for messages from other tabs.
   */
  init(
    onConflict: ConflictCallback,
    onForcedLogout: ForcedLogoutCallback,
  ): void {
    this._onConflict = onConflict;
    this._onForcedLogout = onForcedLogout;

    if (typeof BroadcastChannel === 'undefined') {
      console.warn('[SessionGuard] BroadcastChannel not supported — single-tab guard disabled');
      return;
    }

    this.channel = new BroadcastChannel(CHANNEL_NAME);
    this.channel.onmessage = (ev: MessageEvent<SessionMessage>) => {
      this.handleMessage(ev.data);
    };
  }

  /**
   * Check if another tab already has an active session.
   * Returns a promise that resolves to `null` (no conflict) or conflict info.
   */
  checkForExistingSession(): Promise<TabConflictInfo | null> {
    return new Promise((resolve) => {
      if (!this.channel) {
        resolve(null);
        return;
      }

      let resolved = false;
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve(null);
        }
      }, 500); // wait up to 500 ms for a response

      const handler = (ev: MessageEvent<SessionMessage>) => {
        if (resolved) return;
        const msg = ev.data;
        if (msg.type === 'SESSION_PONG' && msg.tabId !== this.tabId) {
          resolved = true;
          clearTimeout(timeout);
          resolve({ existingTabId: msg.tabId, agentId: msg.agentId });
        }
      };

      this.channel.addEventListener('message', handler);

      // Send a ping — any tab holding a session will respond with PONG
      this.channel.postMessage({ type: 'SESSION_PING', tabId: this.tabId });

      // Cleanup listener after timeout
      setTimeout(() => {
        this.channel?.removeEventListener('message', handler);
      }, 600);
    });
  }

  /**
   * Claim the session for this tab. Other tabs will be notified.
   */
  claimSession(agentId: string): void {
    this._agentId = agentId;

    // Write to localStorage as a fallback for tabs that miss BroadcastChannel
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ tabId: this.tabId, agentId, ts: Date.now() }),
      );
    } catch { /* quota errors */ }

    // Broadcast claim
    this.channel?.postMessage({
      type: 'SESSION_CLAIM',
      tabId: this.tabId,
      agentId,
    } satisfies SessionMessage);

    // Start heartbeat so other tabs can discover us
    this.startHeartbeat();
  }

  /**
   * Tell the other tab to log out (takeover).
   */
  requestTakeover(): void {
    this.channel?.postMessage({
      type: 'SESSION_TAKEOVER',
      tabId: this.tabId,
    } satisfies SessionMessage);
  }

  /**
   * Release the session (e.g. on logout).
   */
  releaseSession(): void {
    this._agentId = null;
    this.stopHeartbeat();

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.tabId === this.tabId) {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch { /* ignore */ }

    this.channel?.postMessage({
      type: 'SESSION_RELEASE',
      tabId: this.tabId,
    } satisfies SessionMessage);
  }

  /**
   * Clean up everything.
   */
  destroy(): void {
    this.releaseSession();
    this.channel?.close();
    this.channel = null;
  }

  // ---- private ----

  private handleMessage(msg: SessionMessage): void {
    switch (msg.type) {
      case 'SESSION_PING':
        // Another tab is asking if someone holds the session
        if (this._agentId && msg.tabId !== this.tabId) {
          this.channel?.postMessage({
            type: 'SESSION_PONG',
            tabId: this.tabId,
            agentId: this._agentId,
          } satisfies SessionMessage);
        }
        break;

      case 'SESSION_CLAIM':
        // Another tab claimed the session — if we hold one, notify conflict
        if (this._agentId && msg.tabId !== this.tabId) {
          this._onConflict?.({
            existingTabId: msg.tabId,
            agentId: msg.agentId,
          });
        }
        break;

      case 'SESSION_TAKEOVER':
        // The other tab wants us to log out
        if (this._agentId && msg.tabId !== this.tabId) {
          console.warn('[SessionGuard] Forced logout — another tab took over');
          this._agentId = null;
          this.stopHeartbeat();
          this._onForcedLogout?.();
        }
        break;

      case 'SESSION_RELEASE':
        // Another tab released — nothing to do
        break;
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ tabId: this.tabId, agentId: this._agentId, ts: Date.now() }),
        );
      } catch { /* ignore */ }
    }, HEARTBEAT_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}

/** Singleton */
export const sessionGuard = new SessionGuard();
export default sessionGuard;
