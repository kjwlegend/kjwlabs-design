/**
 * Procedural Web Audio synthesizer for Atelier Gravitas.
 * Default state: OFF (muted until the reader opts in via the masthead toggle).
 * Emits restrained, tactile paper, book-page turn, and broad-nib ink sounds.
 */

export class AtelierSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private armed = false;
  private muted = true;
  private lastNibTime = 0;
  private lastTurnTime = 0;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isEnabled(): boolean {
    return !this.muted;
  }

  public isEngaged(): boolean {
    return !this.muted && this.ctx !== null && this.ctx.state === 'running';
  }

  public async toggle(): Promise<boolean> {
    if (this.muted) {
      this.muted = false;
      this.armed = true;
      await this.unlock();
      this.playPaperTap(false);
    } else {
      this.muted = true;
      this.armed = false;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      }
    }
    this.notify();
    return !this.muted;
  }

  public async unlock(): Promise<void> {
    if (this.muted || !this.armed) return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 20;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.16;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.36;
        this.masterGain.connect(compressor);
        compressor.connect(this.ctx.destination);

        this.noiseBuffer = this.createCottonNoiseBuffer(this.ctx);
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      if (this.masterGain && !this.muted) {
        this.masterGain.gain.setTargetAtTime(0.36, this.ctx.currentTime, 0.02);
      }
      this.notify();
    } catch {
      // Ignore audio errors in restricted environments
    }
  }

  private createCottonNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.996 * b0 + white * 0.028;
      b1 = 0.984 * b1 + white * 0.031;
      b2 = 0.948 * b2 + white * 0.045;
      let sample = (b0 + b1 + b2 + white * 0.11) * 0.38;
      if (Math.random() < 0.0014) {
        sample += (Math.random() * 2 - 1) * 0.14;
      }
      data[i] = Math.max(-1, Math.min(1, sample));
    }
    return buffer;
  }

  private ready(): { ctx: AudioContext; dest: AudioNode } | null {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return null;
    }
    return { ctx: this.ctx, dest: this.masterGain };
  }

  /**
   * 600gsm archival cotton rag origami fold/unfold rustle & gentle paper crease settle.
   */
  public playPaperFold(opening: boolean): void {
    const env = this.ready();
    if (!env || !this.noiseBuffer) return;

    const { ctx, dest } = env;
    const now = ctx.currentTime;
    const duration = opening ? 0.34 : 0.26;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 460;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    if (opening) {
      bp.frequency.setValueAtTime(760, now);
      bp.frequency.exponentialRampToValueAtTime(2050, now + duration * 0.58);
      bp.frequency.exponentialRampToValueAtTime(980, now + duration);
    } else {
      bp.frequency.setValueAtTime(1780, now);
      bp.frequency.exponentialRampToValueAtTime(640, now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.032);
    gain.gain.linearRampToValueAtTime(0.09, now + duration * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.4, duration + 0.05);

    const settleAt = now + (opening ? 0.21 : 0.17);
    const settleOsc = ctx.createOscillator();
    const settleGain = ctx.createGain();
    settleOsc.type = 'sine';
    settleOsc.frequency.setValueAtTime(opening ? 210 : 165, settleAt);
    settleOsc.frequency.exponentialRampToValueAtTime(78, settleAt + 0.028);

    settleGain.gain.setValueAtTime(0.0001, settleAt);
    settleGain.gain.linearRampToValueAtTime(0.04, settleAt + 0.003);
    settleGain.gain.exponentialRampToValueAtTime(0.0001, settleAt + 0.032);

    settleOsc.connect(settleGain);
    settleGain.connect(dest);
    settleOsc.start(settleAt);
    settleOsc.stop(settleAt + 0.04);
  }

  /**
   * 150gsm sewn-book sheet turn sweep (lift, soft air arc, gentle gutter settle).
   */
  public playPageTurn(forward = true): void {
    const env = this.ready();
    if (!env || !this.noiseBuffer) return;

    const now = env.ctx.currentTime;
    if (now - this.lastTurnTime < 0.14) return;
    this.lastTurnTime = now;

    const { ctx, dest } = env;
    const duration = 0.3;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 580;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.8;
    bp.frequency.setValueAtTime(forward ? 940 : 1280, now);
    bp.frequency.exponentialRampToValueAtTime(forward ? 2400 : 1850, now + duration * 0.48);
    bp.frequency.exponentialRampToValueAtTime(840, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.04);
    gain.gain.linearRampToValueAtTime(0.08, now + duration * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.5, duration + 0.04);
  }

  /**
   * Delicate whisper of a broad-nib fountain pen gliding across textured cotton paper.
   */
  public playNibStroke(speedPxPerSec: number): void {
    const env = this.ready();
    if (!env || !this.noiseBuffer) return;

    const now = env.ctx.currentTime;
    if (now - this.lastNibTime < 0.048) return;

    const intensity = Math.min(1, Math.max(0.08, speedPxPerSec / 1400));
    this.lastNibTime = now;

    const { ctx, dest } = env;
    const dur = 0.055;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.6;
    bp.frequency.setValueAtTime(1750 + intensity * 1350, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.036 * intensity, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, Math.random() * 0.7, dur + 0.02);
  }

  /**
   * Soft tactile paper/woodblock press tap for editorial UI toggles.
   */
  public playPaperTap(accent = false): void {
    const env = this.ready();
    if (!env) return;

    const { ctx, dest } = env;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 280 : 380, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 110 : 145, now + 0.022);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = accent ? 950 : 1300;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(accent ? 0.075 : 0.048, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  /**
   * Damped carved stone seal pressing onto 600gsm cotton paper over a felt desk pad.
   */
  public playSealPress(strength = 0.75): void {
    const env = this.ready();
    if (!env) return;

    const { ctx, dest } = env;
    const now = ctx.currentTime;
    const power = Math.min(1, Math.max(0.3, strength));

    // Low warm felt-damped body thump
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 + power * 28, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16 * power, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);

    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.105);

    // Subtle paper-fiber kiss when lifting the seal
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150;
      bp.Q.value = 1.6;

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0008, now + 0.012);
      ng.gain.linearRampToValueAtTime(0.05 * power, now + 0.032);
      ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.09);

      src.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
      src.start(now + 0.01, Math.random() * 0.4, 0.1);
    }
  }
}

export const soundEngine = new AtelierSoundEngine();
