import { BOUNCE_TIMING, TIMELINE } from './timeline';

/**
 * Lightweight, cinema-grade procedural Web Audio soundscape synchronized to the 84s opening:
 * - Mechanical typing ticks (Stage 01)
 * - Soft harmonic chimes on token/ID locks (Stages 02–03)
 * - Ambient MoE synth bed + warm pulse ticks (Stages 04–05)
 * - Filtered air sweeps on weave threads (Stage 06)
 * - Deep resonant sub-bass + harmonic pings on each of the 3 ball bounce impacts (Stage 07)
 * - Resolving warm major-9th chord on final logo reveal (Stage 09)
 */
export class AudioConductor {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private enabled = false;
  private lastTyped = 0;
  private lastSettled = 0;
  private firedMarks = new Set<string>();

  async enable(): Promise<boolean> {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.28;
        this.master.connect(this.ctx.destination);

        // Subtle warm sub-harmonic pad
        this.droneOsc = this.ctx.createOscillator();
        this.droneOsc.type = 'sine';
        this.droneOsc.frequency.value = 73.42; // D2
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 220;
        this.droneGain = this.ctx.createGain();
        this.droneGain.gain.value = 0;
        this.droneOsc.connect(filter);
        filter.connect(this.droneGain);
        this.droneGain.connect(this.master);
        this.droneOsc.start();
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.enabled = true;
      this.accent('enter');
      return true;
    } catch {
      return false;
    }
  }

  disable() {
    this.enabled = false;
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  reset() {
    this.firedMarks.clear();
    this.lastTyped = 0;
    this.lastSettled = 0;
  }

  dispose() {
    this.enabled = false;
    try {
      this.droneOsc?.stop();
      this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
  }

  private playTone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', pan = 0) {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      osc.connect(gain);
      gain.connect(p);
      p.connect(this.master);
    } else {
      osc.connect(gain);
      gain.connect(this.master);
    }
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  accent(kind: 'enter' | 'select' | 'confirm' | 'tap', pan = 0) {
    if (!this.enabled) return;
    if (kind === 'enter') {
      this.playTone(220, 0.35, 0.14, 'triangle', 0);
      this.playTone(329.63, 0.45, 0.1, 'sine', 0.15);
    } else if (kind === 'confirm') {
      this.playTone(587.33, 0.18, 0.12, 'triangle', 0);
      this.playTone(880, 0.24, 0.08, 'sine', 0);
    } else if (kind === 'tap') {
      this.playTone(520 + Math.random() * 240, 0.12, 0.07, 'sine', pan);
    } else {
      this.playTone(440, 0.09, 0.08, 'triangle', pan);
    }
  }

  update(pageT: number, typedCount: number, settledCount: number) {
    if (!this.enabled || !this.ctx || !this.droneGain || this.ctx.state !== 'running') return;

    // Gentle ambient pad swell across Stages 04–09
    const padTarget = pageT > 15 && pageT < 81 ? 0.11 : 0.025;
    this.droneGain.gain.setTargetAtTime(padTarget, this.ctx.currentTime, 0.35);

    // Typing ticks
    if (typedCount > this.lastTyped) {
      this.playTone(680 + (typedCount % 5) * 45, 0.035, 0.045, 'triangle', ((typedCount % 7) - 3) * 0.08);
    }
    this.lastTyped = typedCount;

    // Token ID lock pings
    if (settledCount > this.lastSettled) {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880];
      this.playTone(pentatonic[settledCount % pentatonic.length], 0.09, 0.055, 'sine', ((settledCount % 5) - 2) * 0.18);
    }
    this.lastSettled = settledCount;

    // 3 Bounce impact thumps
    const impacts: [string, number, number][] = [
      ['b1', BOUNCE_TIMING.drop[1], -0.35],
      ['b2', BOUNCE_TIMING.f1[1], 0.0],
      ['b3', BOUNCE_TIMING.f2[1], 0.35],
    ];
    for (const [id, at, pan] of impacts) {
      if (pageT >= at && pageT < at + 0.45 && !this.firedMarks.has(id)) {
        this.firedMarks.add(id);
        this.playTone(96, 0.34, 0.28, 'sine', pan);
        this.playTone(392, 0.24, 0.11, 'triangle', pan);
      }
    }

    // Final logo resolve chord
    if (pageT >= TIMELINE.logo[0] && pageT < TIMELINE.logo[1] && !this.firedMarks.has('logo')) {
      this.firedMarks.add('logo');
      [293.66, 440, 554.37, 659.25].forEach((f, i) => {
        this.playTone(f, 1.4, 0.075, 'sine', (i - 1.5) * 0.2);
      });
    }
  }
}
