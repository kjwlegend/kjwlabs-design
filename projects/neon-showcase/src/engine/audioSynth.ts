import { appState, notifyState } from './state';

/**
 * GOOGLE NEON — 100% Procedural Web Audio API Synthesizer
 * - Ambient C-Lydian crystalline drone pad with stereo shimmer delay
 * - Interactive glass-harp pluck instrument
 * - Sub-bass supernova shockwave synth
 * - Precision tactile telemetry micro-ticks
 * - Live 64-bin FFT Analyser feeding WebGL2 shaders
 */

const LYDIAN_SCALE_HZ = [
  130.81, 146.83, 164.81, 185.0, 196.0, 220.0, 246.94,
  261.63, 293.66, 329.63, 369.99, 392.0, 440.0, 493.88,
  523.25, 587.33, 659.25, 739.99, 783.99, 880.0, 987.77,
];

export class NeonAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private delayNode: DelayNode | null = null;
  private padGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private fftBuffer = new Uint8Array(64);
  private started = false;
  private lastPluckTime = 0;

  public async toggle(force?: boolean): Promise<boolean> {
    const next = force !== undefined ? force : !appState.audioEnabled;
    if (next) {
      await this.enable();
    } else {
      this.disable();
    }
    return appState.audioEnabled;
  }

  public async enable(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;

      // Stereo crystalline shimmer delay network
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.42;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2600;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(fb);
      fb.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.setupAmbientPad();
      this.started = true;
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.masterGain!.gain.cancelScheduledValues(now);
    this.masterGain!.gain.setTargetAtTime(0.42, now, 0.25);

    appState.audioEnabled = true;
    notifyState();
    this.playIgnitionChord();
  }

  public disable(): void {
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }
    appState.audioEnabled = false;
    notifyState();
  }

  private setupAmbientPad(): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.16;

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 520;
    this.padFilter.Q.value = 2.4;

    // Lush Cmaj9#11 harmonic bed
    const notes = [65.41, 98.0, 130.81, 185.0, 246.94];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 2) * 5.5;

      const oscGain = ctx.createGain();
      oscGain.gain.value = idx === 0 ? 0.32 : 0.16;
      osc.connect(oscGain);
      oscGain.connect(this.padFilter!);
      osc.start();
    });

    // Subtle slow breathing LFO on filter cutoff
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padFilter.frequency);
    lfo.start();

    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.masterGain);
    this.padGain.connect(this.delayNode);
  }

  public playIgnitionChord(): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const freqs = [261.63, 329.63, 392.0, 587.33, 739.99];
    freqs.forEach((f, i) => {
      setTimeout(() => this.triggerGlassNote(f, 0.14, (i - 2) * 0.25), i * 55);
    });
  }

  public playPluck(nx: number, ny: number): void {
    if (!appState.audioEnabled || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPluckTime < 65) return;
    this.lastPluckTime = nowMs;

    const idx = Math.min(LYDIAN_SCALE_HZ.length - 1, Math.max(0, Math.floor(nx * LYDIAN_SCALE_HZ.length)));
    const freq = LYDIAN_SCALE_HZ[idx];
    const pan = (nx - 0.5) * 1.4;
    const amp = 0.14 + ny * 0.14;
    this.triggerGlassNote(freq, amp, pan);
  }

  private triggerGlassNote(freq: number, volume: number, panVal: number): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // FM Bell/Glass Carrier + Modulator
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, now);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2.0, now);
    modGain.gain.setValueAtTime(freq * 0.85, now);
    modGain.gain.exponentialRampToValueAtTime(1.0, now + 0.55);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panVal)), now);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);
    panner.connect(this.delayNode);

    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 1.5);
    mod.stop(now + 1.5);
  }

  public playSupernova(): void {
    if (!appState.audioEnabled || !this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Sub-bass gravitational collapse boom
    const sub = ctx.createOscillator();
    const subEnv = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.85);
    subEnv.gain.setValueAtTime(0.001, now);
    subEnv.gain.linearRampToValueAtTime(0.55, now + 0.02);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
    sub.connect(subEnv);
    subEnv.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.4);

    // High crystalline harmonic flare
    this.triggerGlassNote(739.99, 0.16, -0.4);
    this.triggerGlassNote(987.77, 0.14, 0.4);
  }

  public playTick(high = false): void {
    if (!appState.audioEnabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 1850 : 1220, now);
    osc.frequency.exponentialRampToValueAtTime(high ? 920 : 580, now + 0.025);
    env.gain.setValueAtTime(0.045, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public update(pointerNx: number, pointerNy: number): Uint8Array | null {
    if (!this.started || !this.analyser || !this.ctx || !appState.audioEnabled) {
      // Smooth decay to zero when disabled
      appState.audio.bass *= 0.9;
      appState.audio.mid *= 0.9;
      appState.audio.treble *= 0.9;
      appState.audio.energy *= 0.9;
      return null;
    }

    // Subtle pointer filter modulation
    if (this.padFilter) {
      const targetFreq = 320 + (1 - pointerNy) * 950 + appState.gravityHold * 1200;
      this.padFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.15);
    }

    this.analyser.getByteFrequencyData(this.fftBuffer);
    let bass = 0, mid = 0, treble = 0;
    for (let i = 0; i < 8; i++) bass += this.fftBuffer[i];
    for (let i = 8; i < 28; i++) mid += this.fftBuffer[i];
    for (let i = 28; i < 64; i++) treble += this.fftBuffer[i];

    appState.audio.bass = bass / (8 * 255);
    appState.audio.mid = mid / (20 * 255);
    appState.audio.treble = treble / (36 * 255);
    appState.audio.energy = (appState.audio.bass * 0.45 + appState.audio.mid * 0.35 + appState.audio.treble * 0.2);

    return this.fftBuffer;
  }
}
