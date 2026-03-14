// ============================================================
// ASIS Connect UI — WebRTC / SIP service  (sip.js wrapper)
// ============================================================

import {
  UserAgent,
  Registerer,
  Inviter,
  type Invitation,
  SessionState,
  type Session,
} from 'sip.js';
import { DEFAULT_ICE_SERVERS } from '../config';
import type { SipConfig } from '../types';
import { ringtoneService } from './ringtoneService';
import { holdMusicService } from './holdMusicService';

export type SipEventCallback = {
  onRegistered?: () => void;
  onUnregistered?: () => void;
  onRegistrationFailed?: (error: Error) => void;
  onIncomingCall?: (session: Session, callerNumber: string) => void;
  onCallConnected?: (session: Session) => void;
  onCallEnded?: (session: Session) => void;
};

class WebRTCService {
  private userAgent: UserAgent | null = null;
  private registerer: Registerer | null = null;
  private currentSession: Session | null = null;
  private pendingInvitation: Invitation | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private callbacks: SipEventCallback = {};
  private savedMicTrack: MediaStreamTrack | null = null;

  /** Initialise a SIP UserAgent and register with the server */
  async connect(config: SipConfig, callbacks: SipEventCallback): Promise<void> {
    this.callbacks = callbacks;

    // Validate required SIP config before attempting connection
    if (!config.extension || !config.domain || !config.wsUrl) {
      const missing: string[] = [];
      if (!config.extension) missing.push('extension');
      if (!config.domain) missing.push('domain');
      if (!config.wsUrl) missing.push('wsUrl');
      throw new Error(
        `Missing SIP config: ${missing.join(', ')}. ` +
        `Set VITE_SIP_WS_URL and VITE_SIP_DOMAIN in .env, or ensure ` +
        `the login API returns sipExtension, sipDomain, and sipWsUrl.`,
      );
    }

    // Hidden <audio> element for remote media playback
    if (!this.remoteAudio) {
      this.remoteAudio = new Audio();
      this.remoteAudio.autoplay = true;
      document.body.appendChild(this.remoteAudio);
    }

    const sipUri = `sip:${config.extension}@${config.domain}`;
    console.log('[WebRTC] Registering SIP URI:', sipUri, '| WS:', config.wsUrl);

    const uri = UserAgent.makeURI(sipUri);
    if (!uri) {
      throw new Error(
        `Invalid SIP URI: "${sipUri}". Check that extension="${config.extension}" ` +
        `and domain="${config.domain}" are valid.`,
      );
    }

    this.userAgent = new UserAgent({
      uri,
      transportOptions: {
        server: config.wsUrl,
      },
      authorizationUsername: config.extension,
      authorizationPassword: config.password,
      sessionDescriptionHandlerFactoryOptions: {
        peerConnectionConfiguration: {
          iceServers: config.iceServers ?? DEFAULT_ICE_SERVERS,
        },
      },
      delegate: {
        onInvite: (invitation: Invitation) => {
          this.handleIncomingCall(invitation);
        },
      },
    });

    await this.userAgent.start();

    this.registerer = new Registerer(this.userAgent);

    this.registerer.stateChange.addListener((state) => {
      switch (state) {
        case 'Registered':
          this.callbacks.onRegistered?.();
          break;
        case 'Unregistered':
          this.callbacks.onUnregistered?.();
          break;
      }
    });

    try {
      await this.registerer.register();
    } catch (err) {
      this.callbacks.onRegistrationFailed?.(err as Error);
      throw err;
    }
  }

  /** Tear down the SIP stack */
  async disconnect(): Promise<void> {
    if (this.currentSession) {
      try {
        this.hangup();
      } catch {
        /* best effort */
      }
    }
    try {
      await this.registerer?.unregister();
    } catch {
      /* best effort */
    }
    try {
      await this.userAgent?.stop();
    } catch {
      /* best effort */
    }
    this.userAgent = null;
    this.registerer = null;
    this.currentSession = null;
    this.pendingInvitation = null;
    this.savedMicTrack = null;
    holdMusicService.stop();
  }

  // Shared media constraints for all calls
  private readonly mediaConstraints = {
    sessionDescriptionHandlerOptions: {
      constraints: { audio: true, video: false },
    },
  };

  // ---- Outbound call ----

  async makeCall(destination: string): Promise<Session> {
    if (!this.userAgent) throw new Error('SIP not connected');

    const target = UserAgent.makeURI(
      `sip:${destination}@${this.userAgent.configuration.uri.host}`,
    );
    if (!target) throw new Error('Invalid target URI');

    const inviter = new Inviter(this.userAgent, target);
    this.setupSession(inviter);
    await inviter.invite(this.mediaConstraints);
    return inviter;
  }

  // ---- Incoming call ----

  private handleIncomingCall(invitation: Invitation): void {
    console.log('[WebRTC] Incoming INVITE, state:', invitation.state);
    this.pendingInvitation = invitation;
    this.setupSession(invitation);
    const callerNumber =
      invitation.remoteIdentity.uri.user ?? 'Unknown';
    // Start browser ringtone for inbound call
    ringtoneService.start();
    this.callbacks.onIncomingCall?.(invitation, callerNumber);
  }

  async answerCall(): Promise<void> {
    // Prefer the dedicated pendingInvitation; fall back to currentSession
    const invitation = this.pendingInvitation ?? this.currentSession;
    console.log('[WebRTC] answerCall — pendingInvitation:', !!this.pendingInvitation,
      'currentSession:', !!this.currentSession,
      'state:', invitation?.state);
    if (!invitation) throw new Error('No incoming call to answer');
    ringtoneService.stop();
    this.currentSession = invitation;
    this.pendingInvitation = null;
    await (invitation as Invitation).accept(this.mediaConstraints);
  }

  rejectCall(): void {
    const invitation = this.pendingInvitation ?? this.currentSession;
    if (!invitation) return;
    ringtoneService.stop();
    (invitation as Invitation).reject();
    this.pendingInvitation = null;
    this.currentSession = null;
  }

  // ---- In-call controls ----

  hangup(): void {
    if (!this.currentSession) return;
    switch (this.currentSession.state) {
      case SessionState.Initial:
      case SessionState.Establishing:
        if ('cancel' in this.currentSession) {
          (this.currentSession as Inviter).cancel();
        } else {
          (this.currentSession as Invitation).reject();
        }
        break;
      case SessionState.Established:
        this.currentSession.bye();
        break;
      default:
        break;
    }
    this.currentSession = null;
    this.savedMicTrack = null;
    holdMusicService.stop();
  }

  /** Toggle local audio track (mute / unmute) */
  toggleMute(): boolean {
    if (!this.currentSession) return false;
    const sdh = this.currentSession.sessionDescriptionHandler as
      | { peerConnection?: RTCPeerConnection }
      | undefined;
    const pc = sdh?.peerConnection;
    if (!pc) return false;
    const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
    if (sender?.track) {
      sender.track.enabled = !sender.track.enabled;
      return !sender.track.enabled; // true = muted
    }
    return false;
  }

  /** Put the call on hold — replace outgoing audio with hold music */
  async hold(): Promise<void> {
    if (!this.currentSession || this.currentSession.state !== SessionState.Established) return;

    const sdh = this.currentSession.sessionDescriptionHandler as
      | { peerConnection?: RTCPeerConnection }
      | undefined;
    const pc = sdh?.peerConnection;
    if (!pc) return;

    // Find the audio sender and swap its track with hold music
    const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
    if (sender?.track) {
      // Save the original mic track so we can restore it on unhold
      this.savedMicTrack = sender.track;

      // Start hold music and replace the outgoing track
      const musicTrack = holdMusicService.start();
      console.log('[WebRTC] Hold music track:', musicTrack?.id,
        'enabled:', musicTrack?.enabled, 'readyState:', musicTrack?.readyState);
      try {
        await sender.replaceTrack(musicTrack);
        console.log('[WebRTC] Replaced outgoing audio with hold music — sender.track:',
          sender.track?.id, 'enabled:', sender.track?.enabled);
      } catch (err) {
        console.warn('[WebRTC] replaceTrack failed, falling back to mute:', err);
        sender.track.enabled = false;
      }
    }

    // Mute remote audio so the agent doesn't hear the caller
    if (this.remoteAudio) {
      this.remoteAudio.muted = true;
    }

    console.log('[WebRTC] Call placed on hold');
  }

  /** Take the call off hold — restore original mic track */
  async unhold(): Promise<void> {
    if (!this.currentSession || this.currentSession.state !== SessionState.Established) return;

    const sdh = this.currentSession.sessionDescriptionHandler as
      | { peerConnection?: RTCPeerConnection }
      | undefined;
    const pc = sdh?.peerConnection;
    if (!pc) return;

    // Restore the original microphone track
    const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
    if (sender && this.savedMicTrack) {
      try {
        await sender.replaceTrack(this.savedMicTrack);
        this.savedMicTrack.enabled = true;
        console.log('[WebRTC] Restored original mic track');
      } catch (err) {
        console.warn('[WebRTC] replaceTrack (restore) failed:', err);
        // Try re-enabling whatever track is there
        if (sender.track) sender.track.enabled = true;
      }
      this.savedMicTrack = null;
    } else {
      // Fallback: just re-enable the current track
      pc.getSenders().forEach((s) => {
        if (s.track) s.track.enabled = true;
      });
    }

    // Stop hold music generator
    holdMusicService.stop();

    // Unmute remote audio
    if (this.remoteAudio) {
      this.remoteAudio.muted = false;
    }

    console.log('[WebRTC] Call taken off hold');
  }

  /** Blind transfer via REFER */
  async transfer(destination: string): Promise<void> {
    if (!this.currentSession || !this.userAgent) return;
    const target = UserAgent.makeURI(
      `sip:${destination}@${this.userAgent.configuration.uri.host}`,
    );
    if (!target) throw new Error('Invalid transfer target');
    // sip.js ≥ 0.20 uses session.refer(…)
    await (this.currentSession as Session & { refer: (uri: typeof target) => Promise<void> }).refer(target);
  }

  /** Send a DTMF tone */
  sendDtmf(tone: string): void {
    if (!this.currentSession) return;
    const sdh = this.currentSession.sessionDescriptionHandler as
      | { peerConnection?: RTCPeerConnection }
      | undefined;
    const pc = sdh?.peerConnection;
    if (!pc) return;
    const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
    if (sender) {
      (sender as RTCRtpSender & { dtmf?: RTCDTMFSender }).dtmf?.insertDTMF(tone);
    }
  }

  // ---- Private helpers ----

  private setupSession(session: Session): void {
    this.currentSession = session;
    console.log('[WebRTC] setupSession — session state:', session.state);

    session.stateChange.addListener((state: SessionState) => {
      console.log('[WebRTC] Session state changed to:', state);
      switch (state) {
        case SessionState.Established: {
          ringtoneService.stop();
          this.pendingInvitation = null;
          this.currentSession = session;

          // Ensure remoteAudio is unmuted (may have been muted by hold)
          if (this.remoteAudio) {
            this.remoteAudio.muted = false;
          }

          this.attachRemoteAudio(session);
          this.callbacks.onCallConnected?.(session);
          break;
        }
        case SessionState.Terminated:
          ringtoneService.stop();
          if (this.currentSession === session) {
            this.callbacks.onCallEnded?.(session);
            this.currentSession = null;
          }
          if (this.pendingInvitation === session) {
            this.pendingInvitation = null;
          }
          break;
      }
    });
  }

  private attachRemoteAudio(session: Session): void {
    const sdh = session.sessionDescriptionHandler as
      | { peerConnection?: RTCPeerConnection }
      | undefined;
    const pc = sdh?.peerConnection;
    if (!pc || !this.remoteAudio) return;

    // Build stream from any tracks already present
    const remoteStream = new MediaStream();
    pc.getReceivers().forEach((receiver) => {
      if (receiver.track) {
        remoteStream.addTrack(receiver.track);
        console.log('[WebRTC] Attached existing remote track:', receiver.track.kind);
      }
    });
    this.remoteAudio.srcObject = remoteStream;

    // Also listen for tracks arriving later (re-negotiation, delayed media)
    pc.addEventListener('track', (event: RTCTrackEvent) => {
      console.log('[WebRTC] ontrack event — kind:', event.track.kind);
      if (this.remoteAudio) {
        const stream = this.remoteAudio.srcObject as MediaStream | null;
        if (stream) {
          // Avoid duplicates
          if (!stream.getTracks().find((t) => t.id === event.track.id)) {
            stream.addTrack(event.track);
          }
        } else {
          this.remoteAudio.srcObject = new MediaStream([event.track]);
        }
        // Ensure playback starts
        this.remoteAudio.play().catch(() => {});
      }
    });

    // Force-start playback (some browsers need an explicit play)
    this.remoteAudio.play().catch(() => {});

    console.log('[WebRTC] Remote audio attached, tracks:', remoteStream.getTracks().length);
  }

  /** Expose current session for external inspection */
  getSession(): Session | null {
    return this.currentSession;
  }
}

/** Singleton WebRTC service instance */
export const webRTCService = new WebRTCService();
export default webRTCService;
