// ============================================================
// Hold Music Service — generates hold music via Web Audio API
// Plays a pleasant repeating melody through WebRTC to the caller
// ============================================================

/**
 * Melody notes: frequency (Hz) and duration (seconds).
 * A calm, recognisable hold-music pattern using a pentatonic scale.
 */
const MELODY: { freq: number; dur: number }[] = [
  // Phrase 1
  { freq: 523.25, dur: 0.4 },  // C5
  { freq: 587.33, dur: 0.4 },  // D5
  { freq: 659.25, dur: 0.6 },  // E5
  { freq: 523.25, dur: 0.3 },  // C5
  { freq: 0, dur: 0.3 },       // rest
  // Phrase 2
  { freq: 659.25, dur: 0.4 },  // E5
  { freq: 698.46, dur: 0.4 },  // F5
  { freq: 783.99, dur: 0.8 },  // G5
  { freq: 0, dur: 0.4 },       // rest
  // Phrase 3
  { freq: 783.99, dur: 0.3 },  // G5
  { freq: 698.46, dur: 0.3 },  // F5
  { freq: 659.25, dur: 0.3 },  // E5
  { freq: 587.33, dur: 0.3 },  // D5
  { freq: 523.25, dur: 0.8 },  // C5
  { freq: 0, dur: 0.6 },       // rest
  // Phrase 4
  { freq: 392.00, dur: 0.4 },  // G4
  { freq: 523.25, dur: 0.4 },  // C5
  { freq: 659.25, dur: 0.6 },  // E5
  { freq: 523.25, dur: 0.8 },  // C5
  { freq: 0, dur: 1.0 },       // long rest before repeat
];

const GAIN_LEVEL = 0.35; // audible but not harsh

class HoldMusicService {
  private ctx: AudioContext | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;
  private schedulerTimer: ReturnType<typeof setTimeout> | null = null;
  private playing = false;
  private noteIndex = 0;
  private nextNoteTime = 0;

  /**
   * Start generating hold music.
   * Returns the audio MediaStreamTrack that can be sent via WebRTC.
   */
  start(): MediaStreamTrack {
    if (this.ctx && this.playing && this.destination) {
      // Already running — just return the existing track
      return this.destination.stream.getAudioTracks()[0];
    }

    this.ctx = new AudioContext();
    // Ensure AudioContext is running (may be suspended without user gesture)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.destination = this.ctx.createMediaStreamDestination();
    this.playing = true;
    this.noteIndex = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1; // tiny lead-in

    this.scheduleNotes();

    const track = this.destination.stream.getAudioTracks()[0];
    console.log('[HoldMusic] Started — ctx.state:', this.ctx.state,
      'track:', track?.id, 'enabled:', track?.enabled, 'readyState:', track?.readyState);
    return track;
  }

  /** Stop hold music and release resources */
  stop(): void {
    this.playing = false;
    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.destination = null;
    console.log('[HoldMusic] Stopped');
  }

  /** Whether hold music is currently playing */
  get isPlaying(): boolean {
    return this.playing;
  }

  // ---- internals ----

  /**
   * Look-ahead scheduler: schedules notes slightly ahead of real-time
   * so the Web Audio API always has work queued (no gaps / glitches).
   */
  private scheduleNotes(): void {
    if (!this.playing || !this.ctx || !this.destination) return;

    const lookAhead = 0.2; // seconds to schedule ahead

    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      const note = MELODY[this.noteIndex % MELODY.length];
      this.playNote(note.freq, this.nextNoteTime, note.dur);
      this.nextNoteTime += note.dur;
      this.noteIndex++;
    }

    // Re-run the scheduler every 100 ms
    this.schedulerTimer = setTimeout(() => this.scheduleNotes(), 100);
  }

  /** Play a single note (or silence if freq === 0) */
  private playNote(freq: number, startTime: number, duration: number): void {
    if (!this.ctx || !this.destination || freq === 0) return;

    // Main tone (sine wave — soft & pleasant)
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    // Gentle envelope to avoid clicks
    const gain = this.ctx.createGain();
    const attack = 0.02;
    const release = 0.05;
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(GAIN_LEVEL, startTime + attack);
    gain.gain.setValueAtTime(GAIN_LEVEL, startTime + duration - release);
    gain.gain.linearRampToValueAtTime(0, startTime + duration);

    osc.connect(gain);
    gain.connect(this.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}

export const holdMusicService = new HoldMusicService();
export default holdMusicService;
