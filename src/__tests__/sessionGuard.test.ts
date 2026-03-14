/**
 * Tests for SessionGuard
 *
 * Uses a BroadcastChannel mock (provided by happy-dom).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// ── BroadcastChannel mock ─────────────────────────────────────

class MockBroadcastChannel {
  name: string;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  private listeners: Map<string, Set<(ev: MessageEvent) => void>> = new Map();
  static instances: MockBroadcastChannel[] = [];

  constructor(name: string) {
    this.name = name;
    MockBroadcastChannel.instances.push(this);
  }

  postMessage(data: unknown) {
    // Deliver to all OTHER instances with the same name
    MockBroadcastChannel.instances.forEach((ch) => {
      if (ch !== this && ch.name === this.name) {
        const ev = new MessageEvent('message', { data });
        ch.onmessage?.(ev);
        ch.listeners.get('message')?.forEach((fn) => fn(ev));
      }
    });
  }

  addEventListener(type: string, handler: (ev: MessageEvent) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(handler);
  }

  removeEventListener(type: string, handler: (ev: MessageEvent) => void) {
    this.listeners.get(type)?.delete(handler);
  }

  close() {
    MockBroadcastChannel.instances = MockBroadcastChannel.instances.filter((c) => c !== this);
  }
}

// ── Setup / Teardown ──────────────────────────────────────────

beforeEach(() => {
  MockBroadcastChannel.instances = [];
  // @ts-ignore
  globalThis.BroadcastChannel = MockBroadcastChannel;
  localStorage.clear();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.resetModules();
});

// ── Tests ─────────────────────────────────────────────────────

describe('SessionGuard — init', () => {
  it('creates a BroadcastChannel on init', async () => {
    vi.resetModules();
    const { sessionGuard } = await import('../services/sessionGuard');
    sessionGuard.init(() => {}, () => {});
    expect(MockBroadcastChannel.instances.length).toBeGreaterThan(0);
    sessionGuard.destroy();
  });

  it('handles BroadcastChannel unavailable gracefully', async () => {
    // @ts-ignore
    globalThis.BroadcastChannel = undefined;
    vi.resetModules();
    const { sessionGuard } = await import('../services/sessionGuard');
    // Should not throw
    expect(() => sessionGuard.init(() => {}, () => {})).not.toThrow();
  });
});

describe('SessionGuard — claimSession', () => {
  it('stores agentId in localStorage', async () => {
    vi.resetModules();
    const { sessionGuard } = await import('../services/sessionGuard');
    sessionGuard.init(() => {}, () => {});
    sessionGuard.claimSession('agent-8080');

    const raw = localStorage.getItem('asis-connect-active-tab');
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.agentId).toBe('agent-8080');
    sessionGuard.destroy();
  });

  it('updates localStorage timestamp on heartbeat', async () => {
    vi.resetModules();
    const { sessionGuard } = await import('../services/sessionGuard');
    sessionGuard.init(() => {}, () => {});
    sessionGuard.claimSession('agent-8080');

    const before = JSON.parse(localStorage.getItem('asis-connect-active-tab')!).ts;

    // Advance time past one heartbeat interval (2000ms)
    vi.advanceTimersByTime(2500);

    const after = JSON.parse(localStorage.getItem('asis-connect-active-tab')!).ts;
    expect(after).toBeGreaterThanOrEqual(before);
    sessionGuard.destroy();
  });
});

describe('SessionGuard — releaseSession', () => {
  it('clears agentId from localStorage', async () => {
    vi.resetModules();
    const { sessionGuard } = await import('../services/sessionGuard');
    sessionGuard.init(() => {}, () => {});
    sessionGuard.claimSession('agent-8080');
    sessionGuard.releaseSession();

    // The storage key should be gone (this tab owned it)
    const raw = localStorage.getItem('asis-connect-active-tab');
    expect(raw).toBeNull();
    sessionGuard.destroy();
  });
});

describe('SessionGuard — PING/PONG protocol', () => {
  it('a tab holding session responds to PING with PONG', async () => {
    vi.resetModules();
    const { sessionGuard: guard1 } = await import('../services/sessionGuard');

    vi.resetModules();
    const { sessionGuard: guard2 } = await import('../services/sessionGuard');

    const conflict = vi.fn();
    const forceLogout = vi.fn();

    guard1.init(conflict, forceLogout);
    guard1.claimSession('agent-8080');

    guard2.init(() => {}, () => {});

    const result = await guard2.checkForExistingSession();

    // guard1 holds the session, so guard2 should detect a conflict
    expect(result).not.toBeNull();
    expect(result?.agentId).toBe('agent-8080');

    guard1.destroy();
    guard2.destroy();
  });

  it('no existing session resolves to null', async () => {
    vi.resetModules();
    const { sessionGuard } = await import('../services/sessionGuard');
    sessionGuard.init(() => {}, () => {});

    // Advance fake timers to allow the 500ms timeout to fire
    const promise = sessionGuard.checkForExistingSession();
    vi.advanceTimersByTime(600);
    const result = await promise;

    expect(result).toBeNull();
    sessionGuard.destroy();
  });
});

describe('SessionGuard — SESSION_TAKEOVER', () => {
  it('forced logout callback is called on TAKEOVER', async () => {
    vi.resetModules();
    const { sessionGuard: victim } = await import('../services/sessionGuard');

    vi.resetModules();
    const { sessionGuard: attacker } = await import('../services/sessionGuard');

    const forcedLogout = vi.fn();
    victim.init(() => {}, forcedLogout);
    victim.claimSession('agent-8080');

    attacker.init(() => {}, () => {});
    attacker.requestTakeover();

    expect(forcedLogout).toHaveBeenCalledTimes(1);

    victim.destroy();
    attacker.destroy();
  });
});

describe('SessionGuard — SESSION_CLAIM conflict', () => {
  it('onConflict is called when another tab claims session while we hold one', async () => {
    vi.resetModules();
    const { sessionGuard: holder } = await import('../services/sessionGuard');

    vi.resetModules();
    const { sessionGuard: newcomer } = await import('../services/sessionGuard');

    const conflictSpy = vi.fn();
    holder.init(conflictSpy, () => {});
    holder.claimSession('agent-8080');

    // newcomer claims session → holder should see conflict
    newcomer.init(() => {}, () => {});
    newcomer.claimSession('agent-9090');

    expect(conflictSpy).toHaveBeenCalledTimes(1);
    expect(conflictSpy.mock.calls[0][0].agentId).toBe('agent-9090');

    holder.destroy();
    newcomer.destroy();
  });
});

describe('SessionGuard — destroy', () => {
  it('closes the channel on destroy', async () => {
    vi.resetModules();
    const { sessionGuard } = await import('../services/sessionGuard');
    sessionGuard.init(() => {}, () => {});
    sessionGuard.claimSession('8080');
    sessionGuard.destroy();

    // After destroy the channel instance should be removed
    expect(MockBroadcastChannel.instances.length).toBe(0);
  });
});
