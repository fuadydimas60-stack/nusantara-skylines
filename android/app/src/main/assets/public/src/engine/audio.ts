const MUTE_STORAGE_KEY = 'nusantara_audio_muted';

class CityAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private idleSuspendTimer: number | null = null;
  private lastPlayTimes: Record<string, number> = {};
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      } catch {
        this.muted = false;
      }

      // Immediately sleep AudioContext when Android browser enters background to save battery
      const suspendOnHide = () => {
        if (document.hidden) {
          this.suspendContextNow();
        }
      };
      document.addEventListener('visibilitychange', suspendOnHide);
      window.addEventListener('pagehide', () => this.suspendContextNow());
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // Ignore storage failures in private browsing
    }
    if (muted) {
      this.suspendContextNow();
    }
  }

  public toggleMute(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    if (!next) {
      this.playTap();
    }
    return next;
  }

  private suspendContextNow(): void {
    if (this.idleSuspendTimer !== null) {
      window.clearTimeout(this.idleSuspendTimer);
      this.idleSuspendTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  /** Put AudioContext to sleep after short inactivity so mobile/Android battery stays cool */
  private scheduleIdleSuspend(): void {
    if (typeof window === 'undefined') return;
    if (this.idleSuspendTimer !== null) {
      window.clearTimeout(this.idleSuspendTimer);
    }
    this.idleSuspendTimer = window.setTimeout(() => {
      this.idleSuspendTimer = null;
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }, 3500);
  }

  private canTrigger(key: string, minIntervalMs: number): boolean {
    const nowMs = performance.now();
    const prev = this.lastPlayTimes[key] ?? 0;
    if (nowMs - prev < minIntervalMs) return false;
    this.lastPlayTimes[key] = nowMs;
    return true;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx({ latencyHint: 'playback' });
      this.noiseBuffer = this.createSoftRumbleBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.scheduleIdleSuspend();
    return this.ctx;
  }

  /** Pre-generate a reusable warm brown-tinted noise buffer once (zero per-call allocation) */
  private createSoftRumbleBuffer(ctx: AudioContext): AudioBuffer {
    const durationSec = 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Gentle leaky integrator -> warm low-end brown noise rumble
      lastOut = (lastOut + 0.08 * white) / 1.08;
      const env = Math.sin(Math.min(1, i / (bufferSize * 0.14)) * (Math.PI / 2)) *
        Math.exp(-i / (bufferSize * 0.42));
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.8)) * env;
    }
    return buffer;
  }

  public playPlace(kind: 'road' | 'zone' | 'building' | 'park'): void {
    if (!this.canTrigger(`place_${kind}`, kind === 'zone' ? 55 : 40)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.97 + Math.random() * 0.06;

    if (kind === 'road') {
      // Soft tactile click + subtle cushioned asphalt tap
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'sine';
      clickOsc.frequency.setValueAtTime(920 * jitter, now);
      clickOsc.frequency.exponentialRampToValueAtTime(420 * jitter, now + 0.028);
      clickGain.gain.setValueAtTime(0.07, now);
      clickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + 0.036);

      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'triangle';
      thudOsc.frequency.setValueAtTime(185 * jitter, now);
      thudOsc.frequency.exponentialRampToValueAtTime(105 * jitter, now + 0.065);
      thudGain.gain.setValueAtTime(0.085, now);
      thudGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.072);
      thudOsc.connect(thudGain);
      thudGain.connect(ctx.destination);
      thudOsc.start(now);
      thudOsc.stop(now + 0.08);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'zone') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(590 * jitter, now + 0.06);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
    } else if (kind === 'park') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(659.25 * jitter, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(135 * jitter, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Soft low-frequency procedural bulldozer rumble (no external audio files) */
  public playBulldoze(): void {
    if (!this.canTrigger('bulldoze', 75)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    // 1. Warm low-pass filtered noise crumble (pre-cached buffer)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280 * jitter, now);
      filter.frequency.exponentialRampToValueAtTime(75, now + 0.24);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.18, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.26);
    }

    // 2. Soft sub-bass engine/earth rumble layer
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(84 * jitter, now);
    subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    subGain.gain.setValueAtTime(0.11, now);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.23);

    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.24);
  }

  public playLevelUp(): void {
    if (!this.canTrigger('levelup', 160)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.21);
    });
  }

  public playTap(): void {
    if (!this.canTrigger('tap', 30)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.036);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.046);
  }

  public playError(): void {
    if (!this.canTrigger('error', 110)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.setValueAtTime(145, now + 0.055);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }
}

export const cityAudio = new CityAudioEngine();
