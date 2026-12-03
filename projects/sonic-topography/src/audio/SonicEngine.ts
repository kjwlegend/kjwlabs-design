import { PRODUCT_STORY } from '../content/productStory.ts';
import { clamp, lerp } from '../math/mat4.ts';
import type {
  AudioTelemetry,
  ChamberPresetId,
  RoomModeState,
  ScaleMode,
  SilkBandId,
} from '../types.ts';

const SCALES: Record<ScaleMode, readonly number[]> = {
  pentatonic: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33],
  lydian: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19, 21, 23, 24, 26],
  hirajoshi: [2, 4, 5, 9, 10, 14, 16, 17, 21, 22, 26, 28, 29, 33, 34],
};

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

function midiToFreq(midi: number): number {
  return 440.0 * Math.pow(2.0, (midi - 69) / 12.0);
}

function midiToLabel(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

/**
 * Pure zero-asset Web Audio API synthesizer + algorithmic chamber impulse response +
 * stereo delay + FFT analyser. Starts OFF by default per flagship UX standards.
 */
export class SonicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private bowOscA: OscillatorNode | null = null;
  private bowOscB: OscillatorNode | null = null;
  private bowFilter: BiquadFilterNode | null = null;
  private bowGain: GainNode | null = null;
  private bowPanner: StereoPannerNode | null = null;

  private chargeOsc: OscillatorNode | null = null;
  private chargeSubOsc: OscillatorNode | null = null;
  private chargeFilter: BiquadFilterNode | null = null;
  private chargeGain: GainNode | null = null;

  private unlocked = false;
  private enabled = false;
  private userMutedExplicitly = false;
  private scaleMode: ScaleMode = 'pentatonic';
  private chamberPresetId: ChamberPresetId = 'studio';
  private epochWeights: [number, number, number, number] = [1, 0, 0, 0];

  private activeVoiceCount = 0;
  private readonly maxVoices = 16;
  private lastGlissTime = 0;
  private lastGlissIndex = -1;
  private lastNoteFreq = 261.63;
  private lastNoteName = 'C4';

  private freqBytes = new Uint8Array(128);
  public readonly telemetry: AudioTelemetry = {
    unlocked: false,
    enabled: false,
    rms: 0,
    bands: [0, 0, 0, 0],
    spectrum: new Float32Array(64),
    activeFreqHz: 261.63,
    activeNoteName: 'C4',
    activeVoices: 0,
    chargeLevel: 0,
  };

  public isEnabled(): boolean {
    return this.unlocked && this.enabled;
  }

  public isExplicitlyMuted(): boolean {
    return this.userMutedExplicitly;
  }

  public setEpochWeights(weights: readonly [number, number, number, number]): void {
    this.epochWeights[0] = weights[0];
    this.epochWeights[1] = weights[1];
    this.epochWeights[2] = weights[2];
    this.epochWeights[3] = weights[3];
  }

  public setChamberPreset(presetId: ChamberPresetId): void {
    this.chamberPresetId = presetId;
    const preset = PRODUCT_STORY.acousticChamber.presets.find((p) => p.id === presetId);
    if (!preset) return;
    this.scaleMode = preset.scaleMode;

    if (this.ctx && this.dryBus && this.reverbSend && this.delaySend) {
      const now = this.ctx.currentTime;
      this.dryBus.gain.setTargetAtTime(preset.dryGain, now, 0.08);
      this.reverbSend.gain.setTargetAtTime(preset.reverbSend, now, 0.08);
      this.delaySend.gain.setTargetAtTime(preset.delaySend, now, 0.08);
    }
  }

  public resolvePitch(u: number, v: number): { freq: number; note: string; degreeIdx: number } {
    const scale = SCALES[this.scaleMode];
    const t = clamp(u * 0.82 + v * 0.18, 0.0, 0.9999);
    const idx = Math.floor(t * scale.length);
    const midi = 48 + scale[idx];
    return {
      freq: midiToFreq(midi),
      note: midiToLabel(midi),
      degreeIdx: idx,
    };
  }

  public async enableFromGesture(): Promise<boolean> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
      this.setChamberPreset(this.chamberPresetId);
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }

    this.unlocked = this.ctx.state === 'running';
    if (this.unlocked) {
      this.enabled = true;
      this.userMutedExplicitly = false;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.76, this.ctx.currentTime, 0.05);
      }
    }
    this.telemetry.unlocked = this.unlocked;
    this.telemetry.enabled = this.isEnabled();
    return this.isEnabled();
  }

  public async toggleEnabled(): Promise<boolean> {
    if (!this.isEnabled()) {
      return await this.enableFromGesture();
    }
    this.enabled = false;
    this.userMutedExplicitly = true;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.04);
    }
    this.telemetry.enabled = false;
    return false;
  }

  private buildGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.25;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.80;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.86;

    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.24;

    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.14;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createImpulseResponse(ctx, 2.8, 2.3);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.85;

    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.29;
    delayR.delayTime.value = 0.43;
    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.34;
    fbR.gain.value = 0.34;
    const delayTone = ctx.createBiquadFilter();
    delayTone.type = 'lowpass';
    delayTone.frequency.value = 2800;
    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.value = -0.6;
    panR.pan.value = 0.6;

    delaySend.connect(delayL);
    delayL.connect(delayTone);
    delayTone.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);
    delayL.connect(panL);
    delayR.connect(panR);
    panL.connect(compressor);
    panR.connect(compressor);

    dryBus.connect(compressor);
    reverbSend.connect(convolver);
    convolver.connect(reverbReturn);
    reverbReturn.connect(compressor);

    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    this.masterGain = masterGain;
    this.dryBus = dryBus;
    this.reverbSend = reverbSend;
    this.delaySend = delaySend;
    this.analyser = analyser;

    this.buildContinuousVoices(ctx);
  }

  private buildContinuousVoices(ctx: AudioContext): void {
    if (!this.dryBus || !this.reverbSend) return;

    const bowOscA = ctx.createOscillator();
    const bowOscB = ctx.createOscillator();
    bowOscA.type = 'triangle';
    bowOscB.type = 'sine';
    bowOscA.frequency.value = 261.63;
    bowOscB.frequency.value = 392.45;

    const bowFilter = ctx.createBiquadFilter();
    bowFilter.type = 'lowpass';
    bowFilter.frequency.value = 1100;
    bowFilter.Q.value = 2.2;

    const bowGain = ctx.createGain();
    bowGain.gain.value = 0.0;

    const bowPanner = ctx.createStereoPanner();
    bowPanner.pan.value = 0.0;

    bowOscA.connect(bowFilter);
    bowOscB.connect(bowFilter);
    bowFilter.connect(bowGain);
    bowGain.connect(bowPanner);
    bowPanner.connect(this.dryBus);
    bowPanner.connect(this.reverbSend);

    bowOscA.start();
    bowOscB.start();
    this.bowOscA = bowOscA;
    this.bowOscB = bowOscB;
    this.bowFilter = bowFilter;
    this.bowGain = bowGain;
    this.bowPanner = bowPanner;

    const chargeOsc = ctx.createOscillator();
    const chargeSubOsc = ctx.createOscillator();
    chargeOsc.type = 'sawtooth';
    chargeSubOsc.type = 'sine';
    chargeOsc.frequency.value = 130.81;
    chargeSubOsc.frequency.value = 65.41;

    const chargeFilter = ctx.createBiquadFilter();
    chargeFilter.type = 'lowpass';
    chargeFilter.frequency.value = 420;
    chargeFilter.Q.value = 4.2;

    const chargeGain = ctx.createGain();
    chargeGain.gain.value = 0.0;

    chargeOsc.connect(chargeFilter);
    chargeSubOsc.connect(chargeFilter);
    chargeFilter.connect(chargeGain);
    chargeGain.connect(this.dryBus);
    chargeGain.connect(this.reverbSend);

    chargeOsc.start();
    chargeSubOsc.start();
    this.chargeOsc = chargeOsc;
    this.chargeSubOsc = chargeSubOsc;
    this.chargeFilter = chargeFilter;
    this.chargeGain = chargeGain;
  }

  private createImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1.0 - t, decay) * Math.min(1.0, i / (ctx.sampleRate * 0.015));
        const white = (Math.random() * 2 - 1) * env;
        lp = lp * 0.58 + white * 0.42;
        data[i] = lp * 0.85;
      }
      const taps = [0.016, 0.034, 0.062, 0.095];
      for (const tapSec of taps) {
        const idx = Math.floor(tapSec * ctx.sampleRate + ch * 17);
        if (idx < length) {
          data[idx] += (ch === 0 ? 0.14 : -0.14) * Math.exp(-tapSec * 4.0);
        }
      }
    }
    return ir;
  }

  public triggerStrike(
    u: number,
    v: number,
    heightNorm: number,
    strength = 0.7,
    isGentle = false
  ): { freq: number; note: string } {
    const pitch = this.resolvePitch(u, v);
    this.lastNoteFreq = pitch.freq;
    this.lastNoteName = pitch.note;

    if (!this.isEnabled() || !this.ctx || !this.dryBus || !this.reverbSend || !this.delaySend) {
      return { freq: pitch.freq, note: pitch.note };
    }
    if (this.activeVoiceCount >= this.maxVoices) {
      return { freq: pitch.freq, note: pitch.note };
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const [wInk, wMercury, wSilk, wAurora] = this.epochWeights;

    const vel = clamp(strength * (isGentle ? 0.52 : 0.88), 0.08, 1.0);
    const freq = pitch.freq;
    const pan = clamp((u - 0.5) * 1.4, -0.82, 0.82);

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseCutoff = lerp(700, 4400, clamp(v * 0.65 + heightNorm * 0.45, 0, 1));
    filter.frequency.setValueAtTime(baseCutoff * (1.2 + vel * 0.8), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(260, baseCutoff * 0.35), now + 1.4);
    filter.Q.value = lerp(1.2, 4.2, wMercury + wAurora * 0.45);

    const amp = ctx.createGain();
    const chamberDecayMul =
      this.chamberPresetId === 'studio' ? 0.72 : this.chamberPresetId === 'nordic' ? 1.15 : 1.55;
    const attack = wInk * 0.006 + wMercury * 0.004 + wSilk * 0.038 + wAurora * 0.055;
    const decay = (wInk * 1.5 + wMercury * 1.9 + wSilk * 2.1 + wAurora * 2.7) * chamberDecayMul;
    const peakGain = vel * (isGentle ? 0.11 : 0.17);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(peakGain, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);

    const osc1 = ctx.createOscillator();
    osc1.type = wSilk > 0.45 ? 'sawtooth' : wInk > 0.45 ? 'triangle' : 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    const osc2Gain = ctx.createGain();
    osc2.type = 'sine';
    const partialRatio = wAurora > 0.35 ? 1.5 : wSilk > 0.35 ? 1.004 : 2.0;
    osc2.frequency.setValueAtTime(freq * partialRatio, now);
    osc2Gain.gain.setValueAtTime(peakGain * (0.28 + wAurora * 0.32), now);
    osc2Gain.gain.exponentialRampToValueAtTime(0.0001, now + decay * 0.75);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);

    osc1.connect(filter);
    filter.connect(amp);
    amp.connect(panner);
    panner.connect(this.dryBus);
    panner.connect(this.reverbSend);
    panner.connect(this.delaySend);

    this.activeVoiceCount++;
    osc1.start(now);
    osc2.start(now);
    const stopAt = now + attack + decay + 0.08;
    osc1.stop(stopAt);
    osc2.stop(stopAt);

    osc1.onended = () => {
      this.activeVoiceCount = Math.max(0, this.activeVoiceCount - 1);
      osc1.disconnect();
      osc2.disconnect();
      osc2Gain.disconnect();
      filter.disconnect();
      amp.disconnect();
      panner.disconnect();
    };

    return { freq: pitch.freq, note: pitch.note };
  }

  public updateBow(
    u: number,
    v: number,
    speed: number,
    heightNorm: number,
    activeInChamber: boolean,
    isCharging: boolean
  ): { freq: number; note: string } {
    const pitch = this.resolvePitch(u, v);

    if (activeInChamber && speed > 0.04) {
      this.lastNoteFreq = pitch.freq;
      this.lastNoteName = pitch.note;
    }

    if (!this.isEnabled() || !this.ctx) {
      return { freq: pitch.freq, note: pitch.note };
    }

    const now = this.ctx.currentTime;

    if (activeInChamber && !isCharging && speed > 0.18) {
      const nowMs = performance.now();
      const cooldown = lerp(145, 76, clamp(speed * 0.42, 0, 1));
      if (pitch.degreeIdx !== this.lastGlissIndex && nowMs - this.lastGlissTime > cooldown) {
        this.lastGlissIndex = pitch.degreeIdx;
        this.lastGlissTime = nowMs;
        this.triggerStrike(u, v, heightNorm, clamp(speed * 0.35, 0.18, 0.62), true);
      }
    }

    if (this.bowOscA && this.bowOscB && this.bowFilter && this.bowGain && this.bowPanner) {
      const bowPresence =
        activeInChamber && !isCharging ? clamp((speed - 0.03) * 0.52, 0.0, 1.0) : 0.0;
      const targetGain = bowPresence * 0.075;

      this.bowOscA.frequency.setTargetAtTime(pitch.freq, now, 0.06);
      this.bowOscB.frequency.setTargetAtTime(pitch.freq * 1.5, now, 0.08);
      this.bowFilter.frequency.setTargetAtTime(
        lerp(480, 3400, clamp(v * 0.7 + heightNorm * 0.3 + bowPresence * 0.3, 0, 1)),
        now,
        0.07
      );
      this.bowPanner.pan.setTargetAtTime(clamp((u - 0.5) * 1.2, -0.75, 0.75), now, 0.08);
      this.bowGain.gain.setTargetAtTime(targetGain, now, bowPresence > 0.01 ? 0.06 : 0.16);
    }

    return { freq: pitch.freq, note: pitch.note };
  }

  public updateCharge(u: number, v: number, chargeLevel: number, active: boolean): void {
    this.telemetry.chargeLevel = active ? chargeLevel : 0;
    if (!this.isEnabled() || !this.ctx) return;
    if (!this.chargeOsc || !this.chargeSubOsc || !this.chargeFilter || !this.chargeGain) return;

    const now = this.ctx.currentTime;
    if (!active || chargeLevel <= 0.01) {
      this.chargeGain.gain.setTargetAtTime(0.0, now, 0.05);
      return;
    }

    const pitch = this.resolvePitch(u, v);
    this.chargeOsc.frequency.setTargetAtTime(pitch.freq * lerp(0.5, 1.0, chargeLevel), now, 0.04);
    this.chargeSubOsc.frequency.setTargetAtTime(pitch.freq * 0.25, now, 0.05);
    this.chargeFilter.frequency.setTargetAtTime(lerp(240, 2400, chargeLevel * chargeLevel), now, 0.05);
    this.chargeGain.gain.setTargetAtTime(lerp(0.015, 0.10, chargeLevel), now, 0.05);
  }

  public releaseDetonation(u: number, v: number, chargeLevel: number): void {
    this.telemetry.chargeLevel = 0;
    if (!this.isEnabled() || !this.ctx) return;

    const now = this.ctx.currentTime;
    if (this.chargeGain) {
      this.chargeGain.gain.setTargetAtTime(0.0, now, 0.02);
    }

    const scale = SCALES[this.scaleMode];
    const baseIdx = Math.floor(clamp(u * 0.8 + v * 0.2, 0, 0.999) * (scale.length - 4));
    const offsets = chargeLevel > 0.45 ? [0, 2, 4, 6] : [0, 2];

    offsets.forEach((off, i) => {
      const idx = Math.min(scale.length - 1, baseIdx + off);
      const uOffset = clamp(idx / scale.length, 0.02, 0.98);
      window.setTimeout(() => {
        this.triggerStrike(uOffset, v, 0.75, lerp(0.55, 0.95, chargeLevel) * (1 - i * 0.12), false);
      }, i * 68);
    });
  }

  /**
   * Subtle acoustic tone cue when user switches Act 03 bands or Act 02 calibration (only if sound is ON).
   */
  public previewSilkBand(band: SilkBandId): void {
    if (!this.isEnabled() || !this.ctx || !this.dryBus || !this.reverbSend) return;
    const freqMap: Record<SilkBandId, number> = {
      sub: 55.0,
      mid: 440.0,
      air: 1760.0,
    };
    const freq = freqMap[band];
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const oscHarm = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = 'sine';
    oscHarm.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    oscHarm.frequency.setValueAtTime(freq * (band === 'sub' ? 2.0 : 1.5), now);

    const gHarm = ctx.createGain();
    gHarm.gain.value = 0.28;

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(band === 'sub' ? 0.14 : 0.08, now + 0.03);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    osc.connect(amp);
    oscHarm.connect(gHarm);
    gHarm.connect(amp);
    amp.connect(this.dryBus);
    amp.connect(this.reverbSend);

    osc.start(now);
    oscHarm.start(now);
    osc.stop(now + 1.0);
    oscHarm.stop(now + 1.0);
  }

  public previewRoomCalibration(mode: RoomModeState): void {
    if (!this.isEnabled()) return;
    if (mode === 'uncalibrated') {
      this.triggerStrike(0.28, 0.3, 0.4, 0.55, false);
      window.setTimeout(() => this.triggerStrike(0.32, 0.35, 0.4, 0.45, true), 90);
    } else {
      this.triggerStrike(0.50, 0.5, 0.7, 0.50, false);
    }
  }

  public sampleTelemetry(): AudioTelemetry {
    this.telemetry.unlocked = this.unlocked;
    this.telemetry.enabled = this.isEnabled();
    this.telemetry.activeFreqHz = this.lastNoteFreq;
    this.telemetry.activeNoteName = this.lastNoteName;
    this.telemetry.activeVoices = this.activeVoiceCount;

    if (!this.analyser || !this.isEnabled()) {
      for (let i = 0; i < 4; i++) {
        this.telemetry.bands[i] *= 0.88;
      }
      this.telemetry.rms *= 0.88;
      for (let i = 0; i < this.telemetry.spectrum.length; i++) {
        this.telemetry.spectrum[i] *= 0.88;
      }
      return this.telemetry;
    }

    this.analyser.getByteFrequencyData(this.freqBytes);
    const binCount = this.freqBytes.length;

    let sumSq = 0;
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < binCount; i++) {
      const val = this.freqBytes[i] / 255.0;
      sumSq += val * val;
      if (i < 6) b0 += val;
      else if (i < 20) b1 += val;
      else if (i < 52) b2 += val;
      else b3 += val;

      if (i < 64) {
        this.telemetry.spectrum[i] = lerp(this.telemetry.spectrum[i], val, 0.45);
      }
    }

    this.telemetry.rms = Math.sqrt(sumSq / binCount);
    this.telemetry.bands[0] = clamp((b0 / 6) * 1.45, 0, 1);
    this.telemetry.bands[1] = clamp((b1 / 14) * 1.55, 0, 1);
    this.telemetry.bands[2] = clamp((b2 / 32) * 1.9, 0, 1);
    this.telemetry.bands[3] = clamp((b3 / Math.max(1, binCount - 52)) * 2.4, 0, 1);

    return this.telemetry;
  }
}
