export interface AmbientTrack {
  name: string;
  baseFreqs: number[];
  filterBase: number;
  lfoRate: number;
}

const TRACKS: AmbientTrack[] = [
  {
    name: '01 // LATENT DRIFT',
    baseFreqs: [65.41, 98.0, 146.83, 196.0, 293.66], // C2 suspended harmonic drone
    filterBase: 480,
    lfoRate: 0.11,
  },
  {
    name: '02 // PHOTONIC LATTICE',
    baseFreqs: [73.42, 110.0, 164.81, 220.0, 329.63], // D2 luminous fifths
    filterBase: 620,
    lfoRate: 0.16,
  },
  {
    name: '03 // DEEP RESONANCE',
    baseFreqs: [55.0, 82.41, 123.47, 164.81, 246.94], // A1 obsidian sub-pad
    filterBase: 380,
    lfoRate: 0.08,
  },
];

/**
 * Procedural Web Audio API Generative Soundscape Engine.
 * Zero external audio dependencies; generates real-time stereo ambient harmonics,
 * responds to scroll velocity, plays subtle tactile UI pings, and feeds an AnalyserNode
 * for the top-right capsule waveform visualizer.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfoOsc: OscillatorNode | null = null;
  private waveBuffer = new Uint8Array(64);

  public enabled = false;
  public trackIndex = 0;

  public get currentTrackName(): string {
    return TRACKS[this.trackIndex].name;
  }

  private ensureContext(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = TRACKS[this.trackIndex].filterBase;
    this.filter.Q.value = 1.8;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;
    this.waveBuffer = new Uint8Array(this.analyser.frequencyBinCount);

    this.filter.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.buildTrackVoices();
  }

  private buildTrackVoices(): void {
    if (!this.ctx || !this.filter) return;
    this.stopVoices();

    const track = TRACKS[this.trackIndex];
    const now = this.ctx.currentTime;

    track.baseFreqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const panner = this.ctx!.createStereoPanner();

      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((i - 2) * 5.5, now);

      gain.gain.value = i === 0 ? 0.14 : 0.065 / (1 + i * 0.25);
      panner.pan.value = ((i % 2 === 0 ? -1 : 1) * (0.2 + i * 0.12));

      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.filter!);
      osc.start(now);
      this.oscillators.push(osc);
    });

    // Slow breathing filter LFO
    this.lfoOsc = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    this.lfoOsc.frequency.value = track.lfoRate;
    lfoGain.gain.value = 190;
    this.lfoOsc.connect(lfoGain);
    lfoGain.connect(this.filter.frequency);
    this.lfoOsc.start(now);
  }

  private stopVoices(): void {
    this.oscillators.forEach((o) => {
      try { o.stop(); o.disconnect(); } catch { /* noop */ }
    });
    this.oscillators = [];
    if (this.lfoOsc) {
      try { this.lfoOsc.stop(); this.lfoOsc.disconnect(); } catch { /* noop */ }
      this.lfoOsc = null;
    }
  }

  public toggle(): boolean {
    this.ensureContext();
    if (!this.ctx || !this.masterGain) return false;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.42 : 0.0001, now, 0.35);
    if (this.enabled) {
      this.playChime(587.33, 0.06);
    }
    return this.enabled;
  }

  public switchTrack(delta: number): string {
    this.trackIndex = (this.trackIndex + delta + TRACKS.length) % TRACKS.length;
    if (this.ctx) {
      this.buildTrackVoices();
      this.playChime(440 + this.trackIndex * 88, 0.05);
    }
    return this.currentTrackName;
  }

  public modulateByScroll(velocity: number): void {
    if (!this.enabled || !this.ctx || !this.filter) return;
    const base = TRACKS[this.trackIndex].filterBase;
    const target = Math.min(2400, base + Math.abs(velocity) * 280);
    this.filter.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.14);
  }

  /** Subtle crystalline hover / selection ping */
  public playChime(freq = 660, volume = 0.045): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.22);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public getWaveform(): Uint8Array | null {
    if (!this.enabled || !this.analyser) return null;
    this.analyser.getByteTimeDomainData(this.waveBuffer);
    return this.waveBuffer;
  }
}
