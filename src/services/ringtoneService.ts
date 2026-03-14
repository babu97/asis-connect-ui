// ============================================================
// Ringtone Service — generates a classic phone ring using
// Web Audio API so no external audio file is required.
// ============================================================

class RingtoneService {
  private audioContext: AudioContext | null = null;
  private oscillatorHigh: OscillatorNode | null = null;
  private oscillatorLow: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private ringInterval: ReturnType<typeof setInterval> | null = null;
  private isPlaying = false;

  /**
   * Start playing a repeating ring pattern:
   *   Ring for 1 s → silence 2 s → ring 1 s → …
   *
   * Uses two overlapping sine waves (440 Hz + 480 Hz) which
   * produces the classic North-American telephone ring cadence.
   */
  start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;

    try {
      this.audioContext = new AudioContext();
      this.gainNode = this.audioContext.createGain();
      this.gainNode.gain.value = 0; // start silent
      this.gainNode.connect(this.audioContext.destination);

      // 440 Hz tone
      this.oscillatorHigh = this.audioContext.createOscillator();
      this.oscillatorHigh.type = 'sine';
      this.oscillatorHigh.frequency.value = 440;
      this.oscillatorHigh.connect(this.gainNode);
      this.oscillatorHigh.start();

      // 480 Hz tone
      this.oscillatorLow = this.audioContext.createOscillator();
      this.oscillatorLow.type = 'sine';
      this.oscillatorLow.frequency.value = 480;
      this.oscillatorLow.connect(this.gainNode);
      this.oscillatorLow.start();

      // Ring cadence: 1 s on, 2 s off (3 s cycle)
      const cadence = () => {
        if (!this.gainNode || !this.isPlaying) return;
        // Turn on
        this.gainNode.gain.setValueAtTime(0.25, this.audioContext!.currentTime);
        // Turn off after 1 s
        this.gainNode.gain.setValueAtTime(0, this.audioContext!.currentTime + 1);
      };

      // Play immediately then repeat every 3 s
      cadence();
      this.ringInterval = setInterval(cadence, 3000);

      console.log('[Ringtone] Started ringing');
    } catch (err) {
      console.error('[Ringtone] Failed to start:', err);
      this.cleanup();
    }
  }

  /** Stop the ringtone immediately. */
  stop(): void {
    if (!this.isPlaying) return;
    console.log('[Ringtone] Stopped ringing');
    this.cleanup();
  }

  private cleanup(): void {
    this.isPlaying = false;

    if (this.ringInterval) {
      clearInterval(this.ringInterval);
      this.ringInterval = null;
    }
    try { this.oscillatorHigh?.stop(); } catch { /* already stopped */ }
    try { this.oscillatorLow?.stop(); } catch { /* already stopped */ }
    try { this.audioContext?.close(); } catch { /* already closed */ }

    this.oscillatorHigh = null;
    this.oscillatorLow = null;
    this.gainNode = null;
    this.audioContext = null;
  }
}

/** Singleton ringtone service */
export const ringtoneService = new RingtoneService();
