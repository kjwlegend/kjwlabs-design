import { clamp, lerp } from '../math/mat4.ts';
import { evaluateBaseTerrain, TERRAIN_HALF } from '../terrain/TerrainField.ts';
import type { WaveSolver } from '../terrain/WaveSolver.ts';
import type { AudioTelemetry, PointerSurfaceState } from '../types.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Renders the restrained interactive cursor reticle inside Act 04's Live Acoustic Chamber
 * and draws the live acoustic spectrum + terrain elevation cross-section trace.
 */
export class ChamberOverlay {
  private svgEl: SVGSVGElement;
  private reticleGroup: SVGGElement;
  private reticleOuter: SVGCircleElement;
  private reticleChargeArc: SVGCircleElement;
  private reticleCrossH: SVGLineElement;
  private reticleCrossV: SVGLineElement;
  private reticleText: SVGTextElement;

  private profileCanvas: HTMLCanvasElement | null = null;
  private profileCtx: CanvasRenderingContext2D | null = null;
  private crossSectionBuf = new Float32Array(96);
  private width = 1;
  private height = 1;

  constructor(svgEl: SVGSVGElement) {
    this.svgEl = svgEl;

    this.reticleGroup = document.createElementNS(SVG_NS, 'g');
    this.reticleGroup.setAttribute('class', 'chamber-reticle');
    this.reticleGroup.style.opacity = '0';

    this.reticleOuter = document.createElementNS(SVG_NS, 'circle');
    this.reticleOuter.setAttribute('class', 'reticle-outer');

    this.reticleChargeArc = document.createElementNS(SVG_NS, 'circle');
    this.reticleChargeArc.setAttribute('class', 'reticle-charge');

    this.reticleCrossH = document.createElementNS(SVG_NS, 'line');
    this.reticleCrossH.setAttribute('class', 'reticle-cross');

    this.reticleCrossV = document.createElementNS(SVG_NS, 'line');
    this.reticleCrossV.setAttribute('class', 'reticle-cross');

    this.reticleText = document.createElementNS(SVG_NS, 'text');
    this.reticleText.setAttribute('class', 'reticle-readout');

    this.reticleGroup.append(
      this.reticleOuter,
      this.reticleChargeArc,
      this.reticleCrossH,
      this.reticleCrossV,
      this.reticleText
    );
    this.svgEl.appendChild(this.reticleGroup);
  }

  public attachProfileCanvas(canvas: HTMLCanvasElement): void {
    this.profileCanvas = canvas;
    this.profileCtx = canvas.getContext('2d');
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.svgEl.setAttribute('viewBox', `0 0 ${this.width} ${this.height}`);
  }

  public update(
    pointer: PointerSurfaceState,
    epochWeights: readonly [number, number, number, number],
    waveSolver: WaveSolver,
    audio: AudioTelemetry,
    chamberTintRgb: readonly [number, number, number],
    chamberFocusWeight: number
  ): void {
    this.updateReticle(pointer, chamberFocusWeight);
    this.renderProfileStrip(pointer, epochWeights, waveSolver, audio, chamberTintRgb);
  }

  private updateReticle(pointer: PointerSurfaceState, chamberFocusWeight: number): void {
    const show =
      pointer.active &&
      pointer.overTerrain &&
      pointer.inChamber &&
      chamberFocusWeight > 0.35;

    if (!show) {
      this.reticleGroup.style.opacity = '0';
      return;
    }

    this.reticleGroup.style.opacity = clamp((chamberFocusWeight - 0.35) * 2.0, 0, 1).toFixed(2);
    const x = pointer.screenX;
    const y = pointer.screenY;
    const baseR = 14 + clamp(pointer.speed * 10, 0, 14);
    const chargeR = lerp(baseR, 42, pointer.charge);

    this.reticleOuter.setAttribute('cx', x.toFixed(1));
    this.reticleOuter.setAttribute('cy', y.toFixed(1));
    this.reticleOuter.setAttribute('r', baseR.toFixed(1));

    this.reticleChargeArc.setAttribute('cx', x.toFixed(1));
    this.reticleChargeArc.setAttribute('cy', y.toFixed(1));
    this.reticleChargeArc.setAttribute('r', chargeR.toFixed(1));
    const circ = 2 * Math.PI * chargeR;
    const dash = Math.max(0.01, pointer.charge) * circ;
    this.reticleChargeArc.setAttribute(
      'stroke-dasharray',
      pointer.pressing ? `${dash.toFixed(1)} ${circ.toFixed(1)}` : '4 6'
    );
    this.reticleChargeArc.style.opacity = pointer.pressing ? '0.95' : '0.45';

    this.reticleCrossH.setAttribute('x1', (x - 7).toFixed(1));
    this.reticleCrossH.setAttribute('y1', y.toFixed(1));
    this.reticleCrossH.setAttribute('x2', (x + 7).toFixed(1));
    this.reticleCrossH.setAttribute('y2', y.toFixed(1));

    this.reticleCrossV.setAttribute('x1', x.toFixed(1));
    this.reticleCrossV.setAttribute('y1', (y - 7).toFixed(1));
    this.reticleCrossV.setAttribute('x2', x.toFixed(1));
    this.reticleCrossV.setAttribute('y2', (y + 7).toFixed(1));

    this.reticleText.setAttribute('x', (x + 20).toFixed(1));
    this.reticleText.setAttribute('y', (y - 10).toFixed(1));
    const chargeTxt = pointer.pressing ? ` · RESONANCE ${Math.round(pointer.charge * 100)}%` : '';
    this.reticleText.textContent = `${pointer.noteName} · ${pointer.freqHz.toFixed(0)} Hz${chargeTxt}`;
  }

  private renderProfileStrip(
    pointer: PointerSurfaceState,
    epochWeights: readonly [number, number, number, number],
    waveSolver: WaveSolver,
    audio: AudioTelemetry,
    tint: readonly [number, number, number]
  ): void {
    const canvas = this.profileCanvas;
    const ctx = this.profileCtx;
    if (!canvas || !ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const r = Math.round(tint[0] * 255);
    const g = Math.round(tint[1] * 255);
    const b = Math.round(tint[2] * 255);

    const sliceZ = pointer.inChamber && pointer.overTerrain ? pointer.wz : 0.25;
    const count = this.crossSectionBuf.length;
    waveSolver.sampleCrossSection(sliceZ, count, this.crossSectionBuf);

    // Horizon baseline
    ctx.strokeStyle = 'rgba(241, 245, 250, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.lineTo(w, h * 0.68);
    ctx.stroke();

    // Real-time FFT spectrum bars
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.22)`;
    const bins = 48;
    const barW = w / bins;
    for (let i = 0; i < bins; i++) {
      const mag = audio.spectrum[i] || 0;
      const barH = mag * (h * 0.62);
      ctx.fillRect(i * barW, h - barH, Math.max(1, barW - 1.5), barH);
    }

    // Live topographic wave profile stroke
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.92)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const wx = lerp(-TERRAIN_HALF, TERRAIN_HALF, t);
      const base = evaluateBaseTerrain(wx, sliceZ, epochWeights);
      const elev = base * 0.35 + this.crossSectionBuf[i];
      const px = t * w;
      const py = h * 0.66 - elev * (h * 0.28);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    if (pointer.inChamber && pointer.overTerrain) {
      const px = clamp((pointer.wx + TERRAIN_HALF) / (TERRAIN_HALF * 2), 0, 1) * w;
      const waveVal = waveSolver.sampleHeight(pointer.wx, sliceZ);
      const base = evaluateBaseTerrain(pointer.wx, sliceZ, epochWeights);
      const py = h * 0.66 - (base * 0.35 + waveVal) * (h * 0.28);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, clamp(py, 4, h - 4), 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
