import { clamp, lerp } from '../math/mat4.ts';
import { TERRAIN_HALF, TERRAIN_SIZE } from './TerrainField.ts';

/**
 * 2D Isotropic 9-point Wave Equation Solver with absorbing sponge boundaries,
 * narrative act acoustic field synthesis (Room Standing Waves vs Active Calibration,
 * Silk 3-Band Membrane Resonance), bow wake injection, and packed RG32F GPU buffer.
 */
export class WaveSolver {
  public readonly gridSize: number;
  private uPrev: Float32Array;
  private uCurr: Float32Array;
  private uNext: Float32Array;
  private energy: Float32Array;
  private sponge: Float32Array;
  public readonly gpuData: Float32Array;

  private damping = 0.985;
  private tension = 0.34;
  private waveScale = 1.0;

  constructor(gridSize = 208) {
    this.gridSize = gridSize;
    const total = gridSize * gridSize;
    this.uPrev = new Float32Array(total);
    this.uCurr = new Float32Array(total);
    this.uNext = new Float32Array(total);
    this.energy = new Float32Array(total);
    this.sponge = new Float32Array(total);
    this.gpuData = new Float32Array(total * 2);

    this.buildSpongeMask();
    this.seedInitialRipples();
  }

  private buildSpongeMask(): void {
    const n = this.gridSize;
    const border = 14;
    for (let z = 0; z < n; z++) {
      for (let x = 0; x < n; x++) {
        const dx = Math.min(x, n - 1 - x);
        const dz = Math.min(z, n - 1 - z);
        const d = Math.min(dx, dz);
        const t = clamp(d / border, 0.0, 1.0);
        this.sponge[z * n + x] = lerp(0.84, 1.0, t * t * (3.0 - 2.0 * t));
      }
    }
  }

  private seedInitialRipples(): void {
    this.addImpulse(-0.6, 0.45, 0.16, 0.48);
    this.addImpulse(1.2, -0.5, 0.11, 0.38);
  }

  public setParams(damping: number, tension: number, waveScale: number): void {
    this.damping = clamp(damping, 0.94, 0.997);
    this.tension = clamp(tension, 0.12, 0.48);
    this.waveScale = clamp(waveScale, 0.35, 2.2);
  }

  public worldToGrid(wx: number, wz: number): [number, number] {
    const u = clamp((wx + TERRAIN_HALF) / TERRAIN_SIZE, 0.0, 1.0);
    const v = clamp((wz + TERRAIN_HALF) / TERRAIN_SIZE, 0.0, 1.0);
    return [u * (this.gridSize - 1), v * (this.gridSize - 1)];
  }

  public addImpulse(wx: number, wz: number, amplitude: number, radiusWorld: number): void {
    const n = this.gridSize;
    const [gx, gz] = this.worldToGrid(wx, wz);
    const radCells = Math.max(2, (radiusWorld / TERRAIN_SIZE) * n);
    const rCeil = Math.ceil(radCells * 2.5);
    const inv2Sig2 = 1.0 / (2.0 * radCells * radCells);

    const x0 = Math.max(2, Math.floor(gx - rCeil));
    const x1 = Math.min(n - 3, Math.ceil(gx + rCeil));
    const z0 = Math.max(2, Math.floor(gz - rCeil));
    const z1 = Math.min(n - 3, Math.ceil(gz + rCeil));

    for (let z = z0; z <= z1; z++) {
      const dz = z - gz;
      const row = z * n;
      for (let x = x0; x <= x1; x++) {
        const dx = x - gx;
        const d2 = dx * dx + dz * dz;
        const g = Math.exp(-d2 * inv2Sig2);
        const idx = row + x;
        this.uCurr[idx] = clamp(this.uCurr[idx] + amplitude * g, -1.65, 1.65);
        this.energy[idx] = clamp(this.energy[idx] + Math.abs(amplitude) * g * 1.4, 0.0, 2.0);
      }
    }
  }

  public addDetonationRing(wx: number, wz: number, charge: number): void {
    const n = this.gridSize;
    const [gx, gz] = this.worldToGrid(wx, wz);
    const radiusWorld = lerp(0.45, 0.95, charge);
    const radCells = (radiusWorld / TERRAIN_SIZE) * n;
    const rCeil = Math.ceil(radCells * 2.8);
    const inv2Sig2 = 1.0 / (2.0 * radCells * radCells);
    const amp = lerp(0.55, 1.35, charge);

    const x0 = Math.max(2, Math.floor(gx - rCeil));
    const x1 = Math.min(n - 3, Math.ceil(gx + rCeil));
    const z0 = Math.max(2, Math.floor(gz - rCeil));
    const z1 = Math.min(n - 3, Math.ceil(gz + rCeil));

    for (let z = z0; z <= z1; z++) {
      const dz = z - gz;
      const row = z * n;
      for (let x = x0; x <= x1; x++) {
        const dx = x - gx;
        const r2 = (dx * dx + dz * dz) * inv2Sig2;
        const ricker = (1.0 - 2.0 * r2) * Math.exp(-r2);
        const idx = row + x;
        this.uCurr[idx] = clamp(this.uCurr[idx] + amp * ricker, -1.75, 1.75);
        this.uPrev[idx] = clamp(this.uPrev[idx] - amp * ricker * 0.25, -1.75, 1.75);
        this.energy[idx] = clamp(this.energy[idx] + Math.abs(ricker) * amp * 2.0, 0.0, 2.0);
      }
    }
  }

  /**
   * Act 02: Room Acoustics Standing-Wave Turbulence vs Active Phase-Coherent Calibration.
   */
  public applyRoomAcousticsField(
    dt: number,
    timeSec: number,
    turbulence: number,
    weight: number
  ): void {
    if (weight < 0.04) return;
    const n = this.gridSize;
    const stepGain = dt * 60.0 * weight;
    const invN = 1.0 / (n - 1);

    for (let z = 3; z < n - 3; z += 2) {
      const wz = (z * invN - 0.5) * TERRAIN_SIZE;
      const row = z * n;
      for (let x = 3; x < n - 3; x += 2) {
        const wx = (x * invN - 0.5) * TERRAIN_SIZE;
        const r = Math.hypot(wx, wz);
        const mask = Math.exp(-r * r * 0.065);

        // Uncalibrated chaotic rectangular room standing modes + oblique boundary reflections
        const standingChaos =
          Math.sin(wx * 2.35 + timeSec * 4.4) * Math.cos(wz * 2.15 - timeSec * 3.7) * 0.55 +
          Math.cos((wx - wz) * 3.1 + timeSec * 5.2) * 0.45 +
          Math.sin((wx + wz) * 1.9 - timeSec * 3.1) * 0.35;

        // Calibrated coherent laminar radial acoustic field
        const coherentPulse = Math.cos(r * 1.55 - timeSec * 2.2) * 0.22;

        const targetDrive = lerp(coherentPulse, standingChaos, turbulence);
        const idx = row + x;
        const amp = (turbulence > 0.3 ? 0.020 : 0.0085) * stepGain * mask;
        this.uCurr[idx] = clamp(this.uCurr[idx] + targetDrive * amp, -1.65, 1.65);

        // When switching to calibrated mode, actively damp existing high-frequency chaos
        if (turbulence < 0.35) {
          this.uCurr[idx] *= 1.0 - 0.015 * stepGain * (1.0 - turbulence);
        }
      }
    }
  }

  /**
   * Act 03: Three-Band Silk Diaphragm Frequency Visualization (18 Hz / 1.2 kHz / 28 kHz).
   */
  public applySilkBandField(
    dt: number,
    timeSec: number,
    silkWeights: readonly [number, number, number],
    weight: number
  ): void {
    if (weight < 0.04) return;
    const n = this.gridSize;
    const stepGain = dt * 60.0 * weight;
    const invN = 1.0 / (n - 1);
    const [wSub, wMid, wAir] = silkWeights;

    for (let z = 3; z < n - 3; z += 2) {
      const wz = (z * invN - 0.5) * TERRAIN_SIZE;
      const row = z * n;
      for (let x = 3; x < n - 3; x += 2) {
        const wx = (x * invN - 0.5) * TERRAIN_SIZE;
        const r = Math.hypot(wx, wz);
        const centerEnv = Math.exp(-r * r * 0.11);

        // 18 Hz: Deep slow piston breathing across diaphragm dome
        const subWave = Math.sin(timeSec * 2.5 - r * 0.85) * centerEnv * 0.024;

        // 1.2 kHz: Crisp concentric vocal harmonic nodal patterns
        const midWave =
          Math.cos(wx * 2.2) * Math.cos(wz * 2.2) * Math.sin(timeSec * 5.2) * centerEnv * 0.016;

        // 28 kHz: Fine high-tension capillary air micro-ripples
        const airWave =
          Math.sin(wx * 6.8 + timeSec * 9.5) * Math.cos(wz * 6.4 - timeSec * 8.2) * centerEnv * 0.014;

        const drive = (subWave * wSub + midWave * wMid + airWave * wAir) * stepGain;
        const idx = row + x;
        this.uCurr[idx] = clamp(this.uCurr[idx] + drive, -1.55, 1.55);
      }
    }
  }

  public step(dt: number, audioBass: number, audioTreble: number): void {
    const n = this.gridSize;
    const substeps = dt > 0.022 ? 2 : 1;
    const c2 = this.tension;
    const damp = this.damping;
    const acousticPulse = audioBass * 0.006 + audioTreble * 0.003;

    for (let s = 0; s < substeps; s++) {
      for (let z = 1; z < n - 1; z++) {
        const row = z * n;
        const rowUp = (z - 1) * n;
        const rowDn = (z + 1) * n;
        for (let x = 1; x < n - 1; x++) {
          const idx = row + x;
          const c = this.uCurr[idx];
          const card =
            this.uCurr[idx - 1] +
            this.uCurr[idx + 1] +
            this.uCurr[rowUp + x] +
            this.uCurr[rowDn + x];
          const diag =
            this.uCurr[rowUp + x - 1] +
            this.uCurr[rowUp + x + 1] +
            this.uCurr[rowDn + x - 1] +
            this.uCurr[rowDn + x + 1];

          const lap = 0.666667 * card + 0.166667 * diag - 3.333333 * c;
          let next = (2.0 * c - this.uPrev[idx]) * damp + c2 * lap;
          next *= this.sponge[idx];
          next = clamp(next, -1.75, 1.75);

          this.uNext[idx] = next;

          const vel = next - c;
          const targetEnergy = Math.abs(vel) * 14.0 + Math.abs(next) * 0.45 + acousticPulse;
          this.energy[idx] = clamp(lerp(this.energy[idx] * 0.962, targetEnergy, 0.22), 0.0, 2.0);
        }
      }

      const tmp = this.uPrev;
      this.uPrev = this.uCurr;
      this.uCurr = this.uNext;
      this.uNext = tmp;
    }

    const total = n * n;
    const scale = this.waveScale;
    for (let i = 0; i < total; i++) {
      const o = i * 2;
      this.gpuData[o] = this.uCurr[i] * scale;
      this.gpuData[o + 1] = this.energy[i];
    }
  }

  public sampleHeight(wx: number, wz: number): number {
    const n = this.gridSize;
    const [gx, gz] = this.worldToGrid(wx, wz);
    const x0 = Math.min(n - 2, Math.floor(gx));
    const z0 = Math.min(n - 2, Math.floor(gz));
    const tx = gx - x0;
    const tz = gz - z0;

    const i00 = z0 * n + x0;
    const h00 = this.uCurr[i00];
    const h10 = this.uCurr[i00 + 1];
    const h01 = this.uCurr[i00 + n];
    const h11 = this.uCurr[i00 + n + 1];

    return lerp(lerp(h00, h10, tx), lerp(h01, h11, tx), tz) * this.waveScale;
  }

  public sampleCrossSection(wz: number, sampleCount: number, out: Float32Array): void {
    for (let i = 0; i < sampleCount; i++) {
      const t = i / (sampleCount - 1);
      const wx = lerp(-TERRAIN_HALF, TERRAIN_HALF, t);
      out[i] = this.sampleHeight(wx, wz);
    }
  }

  public clear(): void {
    this.uPrev.fill(0);
    this.uCurr.fill(0);
    this.uNext.fill(0);
    this.energy.fill(0);
  }
}
