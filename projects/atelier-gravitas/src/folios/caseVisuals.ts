import { soundEngine } from '../audio/soundEngine';
import type { CaseVisualKind } from '../content/editorialData';
import {
  createFullscreenProgram,
  createWebGL2Context,
  destroyFullscreenProgram,
  releaseWebGLContext,
  type FullscreenProgram,
} from '../gl/glUtils';
import { MonolithBookCurlStage } from './bookCurlStage';
import {
  GLYPH_MASTERS,
  evalCubic,
  evalCubicDeriv,
  sampleSegmentCurvature,
  type GlyphMaster,
  type Vec2,
} from './glyphMaster';

export type VisualPlateMode = 'final' | 'grid' | 'riso';

export interface CaseInteractiveStage {
  setActive(active: boolean): void;
  setVisible(visible: boolean): void;
  setMode(mode: VisualPlateMode): void;
  destroy(): void;
}

/* ==========================================================================
   1. FOLDED THUMBNAIL & FALLBACK STATIC SVGS (ZERO OVERHEAD)
   ========================================================================== */

function renderMonolithSvg(): string {
  return `
    <svg class="case-svg" viewBox="0 0 480 320" role="img" aria-label="MONOLITH Hand-Sewn Architectural Monograph Spread">
      <rect x="0" y="0" width="480" height="320" fill="#FAF8F3" />
      <g class="final-art-layer">
        <rect x="20" y="18" width="440" height="284" fill="none" stroke="rgba(20,19,17,0.18)" stroke-width="1" />
        <text x="34" y="36" font-family="monospace" font-size="8.5" letter-spacing="1.4" fill="#5A554E">MONOLITH PRESS · ZÜRICH</text>
        <text x="446" y="36" text-anchor="end" font-family="monospace" font-size="8.5" letter-spacing="1.4" fill="#5A554E">320 PP · SMYTH-SEWN</text>

        <!-- Open Linen Board -->
        <rect x="74" y="54" width="332" height="218" fill="#EAE4D6" stroke="#141311" stroke-width="1.2" />
        <!-- Left Page -->
        <rect x="82" y="60" width="158" height="206" fill="#FCF9F2" stroke="rgba(20,19,17,0.28)" stroke-width="0.9" />
        <!-- Right Page with Curled Bottom Corner -->
        <path d="M 240 60 L 398 60 L 398 226 Q 372 232 362 266 L 240 266 Z" fill="#FCF9F2" stroke="rgba(20,19,17,0.28)" stroke-width="0.9" />
        <path d="M 362 266 Q 372 232 398 226 L 368 238 Z" fill="#F1ECE1" stroke="#141311" stroke-width="1" />

        <!-- Center Spine Sewing Ticks -->
        <line x1="240" y1="60" x2="240" y2="266" stroke="rgba(20,19,17,0.35)" stroke-width="1" />
        <line x1="240" y1="90" x2="240" y2="108" stroke="#D9381E" stroke-width="2" />
        <line x1="240" y1="152" x2="240" y2="170" stroke="#D9381E" stroke-width="2" />
        <line x1="240" y1="214" x2="240" y2="232" stroke="#D9381E" stroke-width="2" />

        <!-- Editorial Spread Layout -->
        <text x="98" y="96" font-family="Helvetica Neue, sans-serif" font-size="13" font-weight="800" letter-spacing="1.2" fill="#141311">MONOLITH</text>
        <line x1="98" y1="108" x2="188" y2="108" stroke="#141311" stroke-width="1" />
        <rect x="98" y="126" width="120" height="72" fill="#141311" />
        <rect x="128" y="142" width="52" height="44" fill="#FCF9F2" />
        <rect x="260" y="88" width="116" height="92" fill="none" stroke="#1A45B8" stroke-width="1.1" />
        <line x1="260" y1="180" x2="376" y2="88" stroke="#D9381E" stroke-width="1" stroke-dasharray="3 2" />
        <rect x="260" y="198" width="96" height="6" fill="rgba(20,19,17,0.22)" />
        <rect x="260" y="212" width="74" height="6" fill="rgba(20,19,17,0.14)" />
      </g>
    </svg>
  `;
}

function renderKotoSvg(): string {
  return `
    <svg class="case-svg" viewBox="0 0 480 320" role="img" aria-label="KOTO Museum Spatial Grid &amp; Cotton Fiber Ink Bleed">
      <rect x="0" y="0" width="480" height="320" fill="#FAF8F3" />
      <g class="final-art-layer">
        <rect x="20" y="18" width="440" height="284" fill="none" stroke="rgba(20,19,17,0.18)" stroke-width="1" />
        <polygon points="72,72 238,52 238,252 72,272" fill="#F3EFE6" stroke="#141311" stroke-width="1.3" />
        <polygon points="238,52 408,72 408,272 238,252" fill="#FAF8F3" stroke="#141311" stroke-width="1.3" />
        <line x1="238" y1="42" x2="238" y2="282" stroke="#1A45B8" stroke-width="1.2" stroke-dasharray="4 2" />
        <rect x="92" y="88" width="54" height="54" fill="#141311" />
        <text x="100" y="106" font-family="monospace" font-size="10" font-weight="700" fill="#FAF8F3">A1</text>
        <rect x="92" y="152" width="124" height="44" fill="#D9381E" />
        <text x="102" y="178" font-family="Helvetica Neue, sans-serif" font-size="14" font-weight="700" letter-spacing="1.4" fill="#FAF8F3">KOTO BIENNALE</text>
        <text x="262" y="148" font-family="Helvetica Neue, sans-serif" font-size="42" font-weight="800" letter-spacing="-1" fill="#141311">N° 08</text>
      </g>
    </svg>
  `;
}

function renderSonaSvg(): string {
  return `
    <svg class="case-svg" viewBox="0 0 480 320" role="img" aria-label="SONA Acoustic Frequency Response &amp; Risograph Halftone">
      <rect x="0" y="0" width="480" height="320" fill="#FAF8F3" />
      <g class="final-art-layer">
        <rect x="20" y="18" width="440" height="284" fill="none" stroke="rgba(20,19,17,0.18)" stroke-width="1" />
        <rect x="44" y="48" width="396" height="208" fill="none" stroke="#141311" stroke-width="1.2" />
        <path d="M 44 196 C 88 188, 118 126, 174 124 C 236 122, 294 126, 354 121 C 392 118, 418 134, 440 162" fill="none" stroke="#141311" stroke-width="2.4" />
        <path d="M 44 214 C 102 208, 146 154, 212 148 C 280 142, 344 152, 440 188" fill="none" stroke="#D9381E" stroke-width="1.35" stroke-dasharray="5 3" />
        <ellipse cx="352" cy="196" rx="42" ry="20" transform="rotate(-22 352 196)" fill="none" stroke="#1A45B8" stroke-width="1.1" />
        <ellipse cx="352" cy="196" rx="42" ry="20" transform="rotate(22 352 196)" fill="none" stroke="#1A45B8" stroke-width="1.1" />
      </g>
    </svg>
  `;
}

function renderGravitasSerifSvg(): string {
  return `
    <svg class="case-svg" viewBox="0 0 480 320" role="img" aria-label="Gravitas Serif Bilingual Type Anatomy &amp; Broad-Nib Trajectory">
      <rect x="0" y="0" width="480" height="320" fill="#FAF8F3" />
      <g class="final-art-layer">
        <rect x="20" y="18" width="440" height="284" fill="none" stroke="rgba(20,19,17,0.18)" stroke-width="1" />
        <line x1="44" y1="68" x2="438" y2="68" stroke="rgba(20,19,17,0.14)" stroke-width="0.8" />
        <line x1="44" y1="206" x2="438" y2="206" stroke="rgba(20,19,17,0.26)" stroke-width="1" />
        <text x="140" y="190" text-anchor="middle" font-family="Songti SC, Noto Serif SC, STSong, serif" font-size="146" font-weight="700" fill="#141311">重</text>
        <text x="334" y="204" text-anchor="middle" font-family="Bodoni 72, Didot, Times New Roman, Georgia, serif" font-size="168" font-weight="700" fill="#141311">G</text>
      </g>
    </svg>
  `;
}

export function renderCaseVisualSvg(kind: CaseVisualKind): string {
  switch (kind) {
    case 'monolith':
      return renderMonolithSvg();
    case 'koto':
      return renderKotoSvg();
    case 'sona':
      return renderSonaSvg();
    case 'gravitas-serif':
      return renderGravitasSerifSvg();
  }
}

/* ==========================================================================
   2. CASE 02 (KOTO) · ANISOTROPIC COTTON-FIBER INK BLEED (SUMI + VERMILION)
   ========================================================================== */

type KotoBrushInk = 'mixed' | 'sumi' | 'vermilion';

class KotoInkBleedStage implements CaseInteractiveStage {
  private host: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private simCanvas: HTMLCanvasElement;
  private simCtx: CanvasRenderingContext2D;
  private inkToggleBtn: HTMLButtonElement;

  private readonly simW = 168;
  private readonly simH = 112;
  private water: Float32Array;
  private nextWater: Float32Array;
  private inkDark: Float32Array;
  private nextDark: Float32Array;
  private inkVerm: Float32Array;
  private nextVerm: Float32Array;
  private fiberDirX: Float32Array;
  private fiberDirY: Float32Array;
  private fiberPerm: Float32Array;
  private imgData: ImageData;

  private active = false;
  private visible = true;
  private mode: VisualPlateMode = 'final';
  private brushInk: KotoBrushInk = 'mixed';
  private rafId = 0;
  private width = 480;
  private height = 320;
  private dpr = 1;
  private pointerUv = { x: -1, y: -1 };
  private lastDropUv = { x: -1, y: -1 };
  private brushToggle = 0;
  private ro: ResizeObserver;

  private pickTone(): 'dark' | 'vermilion' {
    if (this.brushInk === 'sumi') return 'dark';
    if (this.brushInk === 'vermilion') return 'vermilion';
    return this.brushToggle % 3 === 0 ? 'vermilion' : 'dark';
  }

  private readonly onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ux = (e.clientX - rect.left) / rect.width;
    const uy = (e.clientY - rect.top) / rect.height;
    this.pointerUv = { x: ux, y: uy };
    const dist = Math.hypot(ux - this.lastDropUv.x, uy - this.lastDropUv.y);
    if (dist > 0.022) {
      this.lastDropUv = { x: ux, y: uy };
      this.brushToggle++;
      this.depositInk(ux, uy, 3.3, 0.28, this.pickTone());
    }
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ux = (e.clientX - rect.left) / rect.width;
    const uy = (e.clientY - rect.top) / rect.height;
    this.brushToggle++;
    this.depositInk(ux, uy, 5.4, 0.56, this.pickTone());
  };

  private readonly onPointerLeave = (): void => {
    this.pointerUv = { x: -1, y: -1 };
  };

  constructor(host: HTMLElement) {
    this.host = host;
    this.host.innerHTML = `
      <div class="case-live-wrap">
        <canvas class="case-live-canvas" aria-label="KOTO Anisotropic Cotton-Fiber Sumi and Vermilion Ink Bleed"></canvas>
        <div class="case-stage-mini-actions">
          <button type="button" class="case-mini-btn" data-koto-ink>墨色: 炭墨×朱砂</button>
          <button type="button" class="case-mini-btn" data-reink>重新落墨 · RE-INK</button>
        </div>
      </div>
    `;

    this.canvas = this.host.querySelector<HTMLCanvasElement>('.case-live-canvas')!;
    this.inkToggleBtn = this.host.querySelector<HTMLButtonElement>('[data-koto-ink]')!;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('KotoInkBleedStage 2D context unavailable');
    this.ctx = ctx;

    this.simCanvas = document.createElement('canvas');
    this.simCanvas.width = this.simW;
    this.simCanvas.height = this.simH;
    const sctx = this.simCanvas.getContext('2d');
    if (!sctx) throw new Error('KotoInkBleedStage offscreen context unavailable');
    this.simCtx = sctx;
    this.imgData = this.simCtx.createImageData(this.simW, this.simH);

    const n = this.simW * this.simH;
    this.water = new Float32Array(n);
    this.nextWater = new Float32Array(n);
    this.inkDark = new Float32Array(n);
    this.nextDark = new Float32Array(n);
    this.inkVerm = new Float32Array(n);
    this.nextVerm = new Float32Array(n);
    this.fiberDirX = new Float32Array(n);
    this.fiberDirY = new Float32Array(n);
    this.fiberPerm = new Float32Array(n);

    this.buildCottonFiberField();
    this.seedInitialComposition();

    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.host.querySelector('[data-reink]')?.addEventListener('click', () => {
      soundEngine.playPaperTap(false);
      this.seedInitialComposition();
    });
    this.inkToggleBtn.addEventListener('click', () => {
      soundEngine.playPaperTap(false);
      this.brushInk =
        this.brushInk === 'mixed' ? 'sumi' : this.brushInk === 'sumi' ? 'vermilion' : 'mixed';
      this.inkToggleBtn.textContent =
        this.brushInk === 'mixed'
          ? '墨色: 炭墨×朱砂'
          : this.brushInk === 'sumi'
            ? '墨色: 松烟炭墨'
            : '墨色: 朱砂印泥';
    });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.host);
    this.resize();
  }

  private buildCottonFiberField(): void {
    const W = this.simW;
    const H = this.simH;
    const creaseX = Math.floor(W * 0.5);

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x;
        const angle =
          0.48 * Math.sin(x * 0.11 + y * 0.06) +
          0.32 * Math.cos(x * 0.05 - y * 0.14) +
          (x < creaseX ? 0.35 : -0.35);
        this.fiberDirX[idx] = Math.cos(angle);
        this.fiberDirY[idx] = Math.sin(angle);

        const poreNoise =
          0.58 +
          0.24 * Math.sin(x * 0.73 + y * 0.37) +
          0.18 * Math.cos(x * 0.29 - y * 0.81);
        const creaseResist = Math.abs(x - creaseX) <= 1 ? 0.24 : 1.0;
        this.fiberPerm[idx] = Math.max(0.18, poreNoise * creaseResist);
      }
    }
  }

  private seedInitialComposition(): void {
    this.water.fill(0);
    this.inkDark.fill(0);
    this.inkVerm.fill(0);

    // Restrained Sumi & Vermilion ink blossoms leaving generous clean white paper
    this.depositInk(0.24, 0.36, 9, 0.38, 'dark');
    this.depositInk(0.35, 0.59, 10, 0.44, 'vermilion');
    this.depositInk(0.73, 0.43, 10, 0.34, 'dark');
    this.depositInk(0.65, 0.66, 7.5, 0.30, 'vermilion');
  }

  private depositInk(
    ux: number,
    uy: number,
    radius: number,
    amount: number,
    tone: 'dark' | 'vermilion'
  ): void {
    const cx = ux * this.simW;
    const cy = uy * this.simH;
    const r2 = radius * radius;
    const x0 = Math.max(1, Math.floor(cx - radius));
    const x1 = Math.min(this.simW - 2, Math.ceil(cx + radius));
    const y0 = Math.max(1, Math.floor(cy - radius));
    const y1 = Math.min(this.simH - 2, Math.ceil(cy + radius));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 > r2) continue;
        const falloff = 1 - Math.sqrt(d2) / radius;
        const idx = y * this.simW + x;
        this.water[idx] = Math.min(1.0, this.water[idx] + falloff * 0.85);
        if (tone === 'vermilion') {
          this.inkVerm[idx] = Math.min(0.95, this.inkVerm[idx] + falloff * amount);
        } else {
          this.inkDark[idx] = Math.min(0.95, this.inkDark[idx] + falloff * amount);
        }
      }
    }
  }

  private stepSimulation(): void {
    const W = this.simW;
    const H = this.simH;

    for (let y = 1; y < H - 1; y++) {
      const row = y * W;
      for (let x = 1; x < W - 1; x++) {
        const idx = row + x;
        const wC = this.water[idx];
        const dC = this.inkDark[idx];
        const vC = this.inkVerm[idx];

        const fx = this.fiberDirX[idx];
        const fy = this.fiberDirY[idx];
        const perm = this.fiberPerm[idx];

        const wR = 0.25 + 0.14 * fx;
        const wL = 0.25 - 0.14 * fx;
        const wD = 0.25 + 0.14 * fy;
        const wU = 0.25 - 0.14 * fy;

        const avgW =
          this.water[idx + 1] * wR +
          this.water[idx - 1] * wL +
          this.water[idx + W] * wD +
          this.water[idx - W] * wU;

        const avgD =
          this.inkDark[idx + 1] * wR +
          this.inkDark[idx - 1] * wL +
          this.inkDark[idx + W] * wD +
          this.inkDark[idx - W] * wU;

        const avgV =
          this.inkVerm[idx + 1] * wR +
          this.inkVerm[idx - 1] * wL +
          this.inkVerm[idx + W] * wD +
          this.inkVerm[idx - W] * wU;

        const flowRate = Math.min(0.4, (wC + avgW) * 0.21 * perm);
        this.nextWater[idx] = Math.max(0, (wC + (avgW - wC) * 0.34 * perm) * 0.96);
        this.nextDark[idx] = Math.min(0.92, (dC + (avgD - dC) * flowRate) * 0.999);
        this.nextVerm[idx] = Math.min(0.92, (vC + (avgV - vC) * flowRate) * 0.999);
      }
    }

    [this.water, this.nextWater] = [this.nextWater, this.water];
    [this.inkDark, this.nextDark] = [this.nextDark, this.inkDark];
    [this.inkVerm, this.nextVerm] = [this.nextVerm, this.inkVerm];
  }

  private renderBufferToSimCanvas(): void {
    const data = this.imgData.data;
    const total = this.simW * this.simH;

    for (let i = 0; i < total; i++) {
      const dark = this.inkDark[i];
      const verm = this.inkVerm[i];
      const wet = this.water[i];
      // High-luminance Xuan / cotton paper white (#FAF8F3 -> 250, 248, 243) — never gray/dirty
      const fiberShade = 0.992 + 0.008 * this.fiberPerm[i];

      let r = 250 * fiberShade;
      let g = 248 * fiberShade;
      let b = 243 * fiberShade;

      // Very gentle moisture tint while ink is wet
      r -= wet * 3;
      g -= wet * 2;
      b -= wet * 0.5;

      const sumi = Math.min(0.88, dark * 0.94);
      const cinnabar = Math.min(0.88, verm * 0.92);

      if (this.mode === 'riso') {
        // Riso 2-plate separation: Vermilion + Cobalt contrast wash
        r = r * (1 - cinnabar * 0.14) * (1 - sumi * 0.72);
        g = g * (1 - cinnabar * 0.78) * (1 - sumi * 0.56);
        b = b * (1 - cinnabar * 0.86) * (1 - sumi * 0.12);
      } else {
        // Pine-soot Sumi charcoal + Mineral Cinnabar Vermilion (#D9381E)
        r = r * (1 - sumi * 0.88) * (1 - cinnabar * 0.13);
        g = g * (1 - sumi * 0.89) * (1 - cinnabar * 0.76);
        b = b * (1 - sumi * 0.90) * (1 - cinnabar * 0.86);
      }

      const p = i * 4;
      data[p] = Math.max(0, Math.min(255, r));
      data[p + 1] = Math.max(0, Math.min(255, g));
      data[p + 2] = Math.max(0, Math.min(255, b));
      data[p + 3] = 255;
    }

    this.simCtx.putImageData(this.imgData, 0, 0);
  }

  private resize(): void {
    const cssW = this.host.clientWidth;
    const cssH = this.host.clientHeight;
    if (cssW < 20 || cssH < 20) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = cssW;
    this.height = cssH;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  public setActive(active: boolean): void {
    this.active = active;
    this.syncLoop();
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.syncLoop();
  }

  public setMode(mode: VisualPlateMode): void {
    this.mode = mode;
    if (this.active) this.renderFrame();
  }

  private syncLoop(): void {
    if (this.active && this.visible) {
      if (!this.rafId) this.rafId = requestAnimationFrame(() => this.tick());
    } else if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick(): void {
    if (!this.active || !this.visible) {
      this.rafId = 0;
      return;
    }
    this.stepSimulation();
    this.renderFrame();
    this.rafId = requestAnimationFrame(() => this.tick());
  }

  private renderFrame(): void {
    this.renderBufferToSimCanvas();

    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, W, H);

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.simCanvas, 0, 0, W, H);

    const sx = W / 480;
    const sy = H / 320;
    ctx.save();
    ctx.scale(sx, sy);

    ctx.strokeStyle = 'rgba(20, 19, 17, 0.20)';
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 18, 440, 284);

    // Folded Silver-Ratio Wings
    ctx.strokeStyle = this.mode === 'riso' ? '#1A45B8' : '#141311';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(72, 72);
    ctx.lineTo(238, 52);
    ctx.lineTo(408, 72);
    ctx.lineTo(408, 272);
    ctx.lineTo(238, 252);
    ctx.lineTo(72, 272);
    ctx.closePath();
    ctx.stroke();

    // Central capillary fold barrier
    ctx.strokeStyle = '#1A45B8';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 2.5]);
    ctx.beginPath();
    ctx.moveTo(238, 36);
    ctx.lineTo(238, 286);
    ctx.stroke();
    ctx.setLineDash([]);

    // Left Wing Spatial Index
    ctx.fillStyle = this.mode === 'riso' ? 'rgba(26, 69, 184, 0.88)' : '#141311';
    ctx.fillRect(92, 88, 52, 52);
    ctx.fillStyle = '#FAF8F3';
    ctx.font = '700 10px monospace';
    ctx.fillText('A1', 100, 106);
    ctx.font = '500 7.5px monospace';
    ctx.fillText('HALL', 100, 131);

    ctx.strokeStyle = '#141311';
    ctx.strokeRect(154, 88, 62, 52);
    ctx.fillStyle = '#141311';
    ctx.font = '700 10px monospace';
    ctx.fillText('B2', 162, 106);

    ctx.fillStyle = this.mode === 'riso' ? 'rgba(26, 69, 184, 0.86)' : '#D9381E';
    ctx.fillRect(92, 152, 124, 42);
    ctx.fillStyle = '#FAF8F3';
    ctx.font = '700 13.5px "Helvetica Neue", sans-serif';
    ctx.fillText('KOTO BIENNALE', 101, 178);

    // Right Wing Architectural Typography
    ctx.fillStyle = '#1A45B8';
    ctx.font = '700 8.5px monospace';
    ctx.fillText('XUAN COTTON · CAPILLARY INK', 262, 98);

    ctx.fillStyle = this.mode === 'riso' ? '#D9381E' : '#141311';
    ctx.font = '800 40px "Helvetica Neue", sans-serif';
    ctx.fillText('N° 08', 262, 146);

    ctx.strokeStyle = '#141311';
    ctx.beginPath();
    ctx.moveTo(262, 162);
    ctx.lineTo(388, 162);
    ctx.stroke();

    ctx.fillStyle = '#141311';
    ctx.font = '700 14px "Songti SC", serif';
    ctx.fillText('现代美术馆双年展', 262, 185);

    ctx.fillStyle = '#5A554E';
    ctx.font = '500 8px monospace';
    ctx.fillText('BRUSH OR CLICK PAPER TO BLEED SUMI & VERMILION INK', 28, 294);

    // Publishing Grid Ruler Layer
    if (this.mode === 'grid') {
      ctx.strokeStyle = 'rgba(26, 69, 184, 0.62)';
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 3]);
      for (const gx of [80, 160, 240, 320, 400]) {
        ctx.beginPath();
        ctx.moveTo(gx, 20);
        ctx.lineTo(gx, 300);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(217, 56, 30, 0.78)';
      ctx.beginPath();
      ctx.moveTo(44, 54);
      ctx.lineTo(436, 266);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(160, 266, 141, -Math.PI * 0.55, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#1A45B8';
      ctx.font = '700 8.5px monospace';
      ctx.fillText('√2 SILVER RATIO · 1 : 1.414', 248, 34);

      if (this.pointerUv.x >= 0) {
        const px = this.pointerUv.x * 480;
        const py = this.pointerUv.y * 320;
        ctx.strokeStyle = 'rgba(217, 56, 30, 0.65)';
        ctx.beginPath();
        ctx.moveTo(px - 10, py);
        ctx.lineTo(px + 10, py);
        ctx.moveTo(px, py - 10);
        ctx.lineTo(px, py + 10);
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.restore();
  }

  public destroy(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.ro.disconnect();
  }
}

/* ==========================================================================
   3. CASE 03 (SONA) · WEBGL2 15°/75°/45° ANGLED-SCREEN RISOGRAPH SHADER
   ========================================================================== */

const SONA_RISO_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uPointer; // [0..1]
uniform int uMode;     // 0 = final, 1 = grid, 2 = riso

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float freqCurveY(float x, float t, float ptrX) {
  float k = clamp((x - 0.1) / 0.8, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.28, k);
  float rolloff = smoothstep(0.76, 1.0, k);
  float ripple = sin(k * 18.0 - t * 1.4 + ptrX * 2.5) * 0.012 * (0.3 + 0.7 * sin(k * 3.14159));
  float flatRef = 0.61 + ripple;
  return mix(0.36, flatRef, rise) - rolloff * 0.13;
}

float phaseCurveY(float x, float t) {
  float k = clamp((x - 0.1) / 0.8, 0.0, 1.0);
  return 0.34 + 0.19 * smoothstep(0.05, 0.55, k) - 0.11 * smoothstep(0.6, 1.0, k) + sin(k * 12.0 + t * 1.1) * 0.01;
}

vec3 evaluateChannels(vec2 p, float t, vec2 ptr) {
  float inBox = step(0.09, p.x) * step(p.x, 0.91) * step(0.18, p.y) * step(p.y, 0.84);
  float boxBorder = inBox * (1.0 - step(0.096, p.x) * step(p.x, 0.904) * step(0.188, p.y) * step(p.y, 0.832));
  float dCurve = abs(p.y - freqCurveY(p.x, t, ptr.x));
  float curveBlack = inBox * (1.0 - smoothstep(0.005, 0.015, dCurve));

  float fc = freqCurveY(p.x, t, ptr.x);
  float bandFill = inBox * (1.0 - smoothstep(fc - 0.24, fc, p.y)) * 0.22;
  float kInt = clamp(boxBorder * 0.85 + curveBlack + bandFill, 0.0, 1.0);

  float dPhase = abs(p.y - phaseCurveY(p.x, t));
  float dash = step(0.38, fract(p.x * 26.0));
  float phaseVerm = inBox * dash * (1.0 - smoothstep(0.004, 0.012, dPhase));

  vec2 focal = p - vec2(0.73, 0.40);
  focal.x *= 1.5;
  float waveR = length(focal);
  float breathe = 0.5 + 0.5 * sin(waveR * 52.0 - t * 2.8);
  float waveMask = exp(-waveR * waveR * 18.0);
  float coreDot = 1.0 - smoothstep(0.015, 0.024, length((p - vec2(0.73, 0.40)) * vec2(1.5, 1.0)));
  float vInt = clamp(phaseVerm * 0.92 + breathe * waveMask * 0.65 + coreDot, 0.0, 1.0);

  vec2 ep1 = mat2(0.92, -0.38, 0.38, 0.92) * ((p - vec2(0.73, 0.40)) * vec2(1.5, 1.0));
  vec2 ep2 = mat2(0.92, 0.38, -0.38, 0.92) * ((p - vec2(0.73, 0.40)) * vec2(1.5, 1.0));
  float ring1 = 1.0 - smoothstep(0.004, 0.012, abs(length(ep1 * vec2(0.68, 1.35)) - (0.095 + 0.012 * sin(t * 2.0))));
  float ring2 = 1.0 - smoothstep(0.004, 0.012, abs(length(ep2 * vec2(0.68, 1.35)) - (0.095 + 0.012 * cos(t * 2.0))));
  float ringOuter = 1.0 - smoothstep(0.003, 0.010, abs(waveR - (0.19 + 0.018 * sin(t * 1.6))));
  float acousticHaze = exp(-waveR * waveR * 10.0) * (0.28 + 0.22 * cos(waveR * 36.0 - t * 2.2));
  float cInt = clamp((ring1 + ring2) * 0.85 + ringOuter * 0.65 + acousticHaze, 0.0, 1.0);

  return vec3(kInt, vInt, cInt);
}

float halftoneDot(vec2 fragPx, float angleRad, float pitchPx, float intensity) {
  float c = cos(angleRad);
  float s = sin(angleRad);
  vec2 rotPx = mat2(c, -s, s, c) * fragPx;
  vec2 cell = rotPx / max(pitchPx, 2.0);
  vec2 local = fract(cell) - 0.5;
  float dist = length(local);
  float radius = sqrt(max(intensity, 0.0)) * 0.60;
  float aa = 1.15 / max(pitchPx, 2.0);
  return 1.0 - smoothstep(radius - aa, radius + aa, dist);
}

void main() {
  vec2 uv = vUv;
  float pitch = uMode == 2 ? 9.0 : 5.4;

  vec2 ptrShift = (uPointer - 0.5) * (uMode == 2 ? 0.022 : 0.0075);
  vec2 driftV = ptrShift + (uMode == 2 ? vec2(0.008, -0.005) : vec2(0.002, -0.001));
  vec2 driftC = -ptrShift + (uMode == 2 ? vec2(-0.007, 0.006) : vec2(-0.002, 0.0015));

  float kVal = evaluateChannels(uv, uTime, uPointer).r;
  float vVal = evaluateChannels(uv - driftV, uTime, uPointer).g;
  float cVal = evaluateChannels(uv - driftC, uTime, uPointer).b;

  // Authentic Risograph screen angles: Vermilion 15 deg, Cobalt 75 deg, Carbon 45 deg
  float dotK = halftoneDot(gl_FragCoord.xy, 0.785398, pitch, kVal);
  float dotV = halftoneDot(gl_FragCoord.xy, 0.261799, pitch, vVal);
  float dotC = halftoneDot(gl_FragCoord.xy, 1.308997, pitch, cVal);

  float tooth = 0.90 + 0.10 * valueNoise(gl_FragCoord.xy * 0.45);
  dotK *= tooth;
  dotV *= tooth;
  dotC *= tooth;

  // Pure high-luminance cotton paper (#FAF8F3)
  vec3 paper = vec3(0.980, 0.973, 0.953) * (0.993 + 0.007 * valueNoise(gl_FragCoord.xy * 0.18));
  vec3 inkK = vec3(0.10, 0.095, 0.088);
  vec3 inkV = vec3(0.851, 0.220, 0.118);
  vec3 inkC = vec3(0.102, 0.271, 0.722);

  vec3 outCol = paper;
  outCol *= mix(vec3(1.0), inkC, clamp(dotC * 0.88, 0.0, 1.0));
  outCol *= mix(vec3(1.0), inkV, clamp(dotV * 0.90, 0.0, 1.0));
  outCol *= mix(vec3(1.0), inkK, clamp(dotK * 0.92, 0.0, 1.0));

  if (uMode == 1) {
    float inBox = step(0.09, uv.x) * step(uv.x, 0.91) * step(0.18, uv.y) * step(uv.y, 0.84);
    float band = inBox * step(0.54, uv.y) * step(uv.y, 0.68);
    outCol = mix(outCol, vec3(0.97, 0.90, 0.88), band * 0.35);

    float bandEdge = inBox * (1.0 - smoothstep(0.002, 0.005, min(abs(uv.y - 0.54), abs(uv.y - 0.68))));
    float centerAxis = inBox * (1.0 - smoothstep(0.002, 0.005, abs(uv.y - 0.61)));
    float logX = pow(max(fract(log(max(uv.x, 0.08)) * 3.8), 1e-4), 16.0);
    outCol = mix(outCol, inkV, bandEdge * 0.72);
    outCol = mix(outCol, inkC, clamp(centerAxis * 0.75 + inBox * logX * 0.45, 0.0, 1.0));
  }

  fragColor = vec4(clamp(outCol, vec3(0.0), vec3(1.0)), 1.0);
}
`;

class SonaRisographStage implements CaseInteractiveStage {
  private host: HTMLElement;
  private canvas: HTMLCanvasElement;
  private hud: HTMLElement;
  private gl: WebGL2RenderingContext | null = null;
  private prog: FullscreenProgram | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uPtr: WebGLUniformLocation | null = null;
  private uMode: WebGLUniformLocation | null = null;

  private active = false;
  private visible = true;
  private mode: VisualPlateMode = 'final';
  private rafId = 0;
  private startT = performance.now();
  private targetPtr = { x: 0.5, y: 0.5 };
  private ptr = { x: 0.5, y: 0.5 };
  private ro: ResizeObserver;

  private readonly onMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.targetPtr.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    this.targetPtr.y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  };

  constructor(host: HTMLElement) {
    this.host = host;
    this.host.innerHTML = `
      <div class="case-live-wrap">
        <canvas class="case-live-canvas" aria-label="SONA Reference-01 3-Color Risograph Halftone Shader"></canvas>
        <div class="case-hud-overlay" aria-hidden="true">
          <div class="case-hud-top">
            <span>SONA REF-01 // LAB CHART RECORD</span>
            <span>20 Hz – 24 kHz · THD &lt; 0.08%</span>
          </div>
          <div class="case-hud-grid-badges">
            <span>TOLERANCE BAND ±1.5 dB</span>
            <span>STANDING WAVE HARMONICS</span>
          </div>
          <div class="case-hud-bottom">
            <span>15° VERMILION · 75° COBALT · 45° CARBON SCREENS</span>
            <span>MOVE POINTER FOR PLATE PARALLAX</span>
          </div>
        </div>
      </div>
    `;

    this.canvas = this.host.querySelector<HTMLCanvasElement>('.case-live-canvas')!;
    this.hud = this.host.querySelector<HTMLElement>('.case-hud-overlay')!;
    this.canvas.addEventListener('pointermove', this.onMove);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.host);
  }

  private initGL(): void {
    if (this.gl) return;
    const gl = createWebGL2Context(this.canvas, { alpha: false });
    if (!gl) {
      this.host.innerHTML = renderSonaSvg();
      return;
    }
    const prog = createFullscreenProgram(gl, SONA_RISO_FRAG);
    if (!prog) {
      releaseWebGLContext(gl);
      this.host.innerHTML = renderSonaSvg();
      return;
    }
    this.gl = gl;
    this.prog = prog;
    gl.useProgram(prog.program);
    this.uRes = gl.getUniformLocation(prog.program, 'uResolution');
    this.uTime = gl.getUniformLocation(prog.program, 'uTime');
    this.uPtr = gl.getUniformLocation(prog.program, 'uPointer');
    this.uMode = gl.getUniformLocation(prog.program, 'uMode');
    this.resize();
  }

  private disposeGL(): void {
    if (!this.gl) return;
    destroyFullscreenProgram(this.gl, this.prog);
    releaseWebGLContext(this.gl);
    this.prog = null;
    this.gl = null;
  }

  private resize(): void {
    if (!this.gl) return;
    const cssW = this.host.clientWidth;
    const cssH = this.host.clientHeight;
    if (cssW < 20 || cssH < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.floor(cssW * dpr);
    const h = Math.floor(cssH * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.initGL();
      this.resize();
      this.syncLoop();
    } else {
      this.stopLoop();
      this.disposeGL();
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.syncLoop();
  }

  public setMode(mode: VisualPlateMode): void {
    this.mode = mode;
    this.hud.classList.toggle('show-grid', mode === 'grid');
    if (this.active && this.gl) this.renderFrame(performance.now());
  }

  private syncLoop(): void {
    if (this.active && this.visible && this.gl) {
      if (!this.rafId) this.rafId = requestAnimationFrame((t) => this.tick(t));
    } else {
      this.stopLoop();
    }
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick(now: number): void {
    if (!this.active || !this.visible || !this.gl) {
      this.rafId = 0;
      return;
    }
    this.ptr.x += (this.targetPtr.x - this.ptr.x) * 0.16;
    this.ptr.y += (this.targetPtr.y - this.ptr.y) * 0.16;
    this.renderFrame(now);
    this.rafId = requestAnimationFrame((t) => this.tick(t));
  }

  private renderFrame(now: number): void {
    if (!this.gl || !this.prog) return;
    const gl = this.gl;
    gl.useProgram(this.prog.program);
    gl.bindVertexArray(this.prog.vao);
    gl.uniform2f(this.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uTime, (now - this.startT) * 0.001);
    gl.uniform2f(this.uPtr, this.ptr.x, this.ptr.y);
    gl.uniform1i(this.uMode, this.mode === 'grid' ? 1 : this.mode === 'riso' ? 2 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  public destroy(): void {
    this.stopLoop();
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.ro.disconnect();
    this.disposeGL();
  }
}

/* ==========================================================================
   4. CASE 04 (GRAVITAS SERIF) · BEZIER SKELETON × 30° BROAD-NIB PEN ENGINE
   ========================================================================== */

interface NibTraceSample {
  x: number;
  y: number;
  halfW: number;
  strokeWidthU: number;
  strokeIndex: number;
}

function buildHull(pts: Vec2[]): Vec2[] {
  const sorted = [...pts].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  if (sorted.length <= 2) return sorted;
  const cross = (o: Vec2, a: Vec2, b: Vec2): number =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Vec2[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Vec2[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

class GravitasBezierAnatomyStage implements CaseInteractiveStage {
  private host: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private slider: HTMLInputElement;
  private morphReadout: HTMLElement;
  private glyphBtns: NodeListOf<HTMLButtonElement>;
  private nibPlayBtn: HTMLButtonElement;

  private active = false;
  private visible = true;
  private mode: VisualPlateMode = 'final';
  private glyphId: GlyphMaster['id'] = 'G';
  private morph = 0.42;
  private targetMorph = 0.42;
  private width = 480;
  private height = 320;
  private dpr = 1;
  private rafId = 0;
  private lastTick = performance.now();
  private pointerGlyph: Vec2 | null = null;
  private ro: ResizeObserver;

  // 30° Broad-Nib Fountain Pen Trajectory Animation
  private readonly nibAngleRad = -Math.PI / 6; // -30 deg in screen Y-down
  private penPlaying = true;
  private penClock = 0; // loops cleanly across [0..6.2] sec (4.6s stroke + 1.6s hold)
  private cachedNibSamples = new Map<GlyphMaster['id'], NibTraceSample[]>();

  private readonly onMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const tf = this.getGlyphTransform();
    this.pointerGlyph = {
      x: (cx - tf.offsetX) / tf.scale,
      y: (cy - tf.offsetY) / tf.scale,
    };
    if (this.active && !this.penPlaying) this.renderFrame();
  };

  private readonly onLeave = (): void => {
    this.pointerGlyph = null;
    if (this.active && !this.penPlaying) this.renderFrame();
  };

  constructor(host: HTMLElement) {
    this.host = host;
    this.host.innerHTML = `
      <div class="case-live-wrap case-bezier-wrap">
        <canvas class="case-live-canvas" aria-label="Gravitas Serif Bezier Skeleton and 30-Degree Broad-Nib Trajectory"></canvas>
        <div class="bezier-control-bar">
          <div class="bezier-glyph-switch" role="group" aria-label="字形样本切换">
            <button type="button" class="bezier-g-btn is-active" data-glyph="G">G</button>
            <button type="button" class="bezier-g-btn" data-glyph="a">a</button>
            <button type="button" class="bezier-g-btn" data-glyph="永">永</button>
          </div>
          <button type="button" class="bezier-nib-btn is-active" data-nib-play aria-pressed="true">✒ 运笔演示</button>
          <label class="bezier-slider-wrap">
            <span>墨稿 ↔ 锚点 ↔ 曲率梳</span>
            <input type="range" class="bezier-morph-slider" min="0" max="1" step="0.01" value="0.42" aria-label="字体工程解剖连续过渡" />
            <em class="bezier-morph-val">42%</em>
          </label>
        </div>
      </div>
    `;

    this.canvas = this.host.querySelector<HTMLCanvasElement>('.case-live-canvas')!;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('GravitasBezierAnatomyStage 2D context unavailable');
    this.ctx = ctx;

    this.slider = this.host.querySelector<HTMLInputElement>('.bezier-morph-slider')!;
    this.morphReadout = this.host.querySelector<HTMLElement>('.bezier-morph-val')!;
    this.glyphBtns = this.host.querySelectorAll<HTMLButtonElement>('.bezier-g-btn');
    this.nibPlayBtn = this.host.querySelector<HTMLButtonElement>('[data-nib-play]')!;

    this.slider.addEventListener('input', () => {
      this.morph = Number(this.slider.value);
      this.targetMorph = this.morph;
      this.morphReadout.textContent = `${Math.round(this.morph * 100)}%`;
      if (this.active) this.renderFrame();
    });

    this.glyphBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playPaperTap(false);
        const nextId = (btn.dataset.glyph as GlyphMaster['id']) || 'G';
        this.glyphId = nextId;
        this.penClock = 0;
        this.glyphBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        if (this.active) this.renderFrame();
      });
    });

    this.nibPlayBtn.addEventListener('click', () => {
      soundEngine.playPaperTap(false);
      this.penPlaying = !this.penPlaying;
      this.nibPlayBtn.classList.toggle('is-active', this.penPlaying);
      this.nibPlayBtn.setAttribute('aria-pressed', String(this.penPlaying));
      if (this.penPlaying) this.penClock = 0;
      this.syncLoop();
      if (this.active) this.renderFrame();
    });

    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerleave', this.onLeave);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.host);
    this.resize();
  }

  private getNibSamples(glyph: GlyphMaster): NibTraceSample[] {
    const cached = this.cachedNibSamples.get(glyph.id);
    if (cached) return cached;

    const samples: NibTraceSample[] = [];
    const baseHalfW = 48;
    const minThick = 14;

    glyph.calligraphyStrokes.forEach((stroke, sIdx) => {
      const nibScale = stroke.nibScale ?? 1.0;
      for (const seg of stroke.segments) {
        const steps = 20;
        for (let i = 0; i <= steps; i++) {
          if (i === 0 && samples.length > 0 && samples[samples.length - 1].strokeIndex === sIdx) {
            continue;
          }
          const t = i / steps;
          const pt = evalCubic(seg, t);
          const d = evalCubicDeriv(seg, t);
          const tangent = Math.atan2(d.y, d.x);
          const angleDiff = Math.abs(Math.sin(tangent - this.nibAngleRad));
          const strokeWidthU = Math.round((baseHalfW * 2 * angleDiff + minThick) * nibScale);
          samples.push({
            x: pt.x,
            y: pt.y,
            halfW: baseHalfW * nibScale,
            strokeWidthU,
            strokeIndex: sIdx,
          });
        }
      }
    });

    this.cachedNibSamples.set(glyph.id, samples);
    return samples;
  }

  private getGlyphTransform(): { scale: number; offsetX: number; offsetY: number } {
    const drawH = Math.max(120, this.height - 44);
    const scale = Math.min(this.width / 1120, drawH / 980);
    const offsetX = (this.width - 1000 * scale) * 0.5;
    const offsetY = (drawH - 1000 * scale) * 0.5 + 8;
    return { scale, offsetX, offsetY };
  }

  private resize(): void {
    const cssW = this.host.clientWidth;
    const cssH = this.host.clientHeight;
    if (cssW < 20 || cssH < 20) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = cssW;
    this.height = cssH;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    if (this.active) this.renderFrame();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.resize();
      this.lastTick = performance.now();
      this.renderFrame();
      this.syncLoop();
    } else {
      this.stopLoop();
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.lastTick = performance.now();
    this.syncLoop();
  }

  public setMode(mode: VisualPlateMode): void {
    this.mode = mode;
    if (mode === 'final') {
      this.targetMorph = 0.08;
    } else if (mode === 'grid') {
      this.targetMorph = 0.96;
    } else {
      this.targetMorph = 0.36;
    }
    this.syncLoop();
    if (this.active) this.renderFrame();
  }

  private syncLoop(): void {
    const needsAnim = this.penPlaying || Math.abs(this.targetMorph - this.morph) > 0.002;
    if (this.active && this.visible && needsAnim) {
      if (!this.rafId) {
        this.lastTick = performance.now();
        this.rafId = requestAnimationFrame((t) => this.tick(t));
      }
    } else {
      this.stopLoop();
    }
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick(now: number): void {
    if (!this.active || !this.visible) {
      this.rafId = 0;
      return;
    }
    const dt = Math.min(0.05, (now - this.lastTick) / 1000);
    this.lastTick = now;

    if (this.penPlaying) {
      this.penClock = (this.penClock + dt) % 6.2;
    }

    const diff = this.targetMorph - this.morph;
    if (Math.abs(diff) > 0.002) {
      this.morph += diff * 0.16;
      this.slider.value = this.morph.toFixed(2);
      this.morphReadout.textContent = `${Math.round(this.morph * 100)}%`;
    } else {
      this.morph = this.targetMorph;
    }

    this.renderFrame();

    if (this.penPlaying || Math.abs(this.targetMorph - this.morph) > 0.002) {
      this.rafId = requestAnimationFrame((t) => this.tick(t));
    } else {
      this.rafId = 0;
    }
  }

  private traceGlyphPath(ctx: CanvasRenderingContext2D, glyph: GlyphMaster): void {
    ctx.beginPath();
    for (const contour of glyph.contours) {
      if (contour.segments.length === 0) continue;
      const first = contour.segments[0].p0;
      ctx.moveTo(first.x, first.y);
      for (const seg of contour.segments) {
        ctx.bezierCurveTo(seg.c1.x, seg.c1.y, seg.c2.x, seg.c2.y, seg.p1.x, seg.p1.y);
      }
      ctx.closePath();
    }
  }

  private getChiselCorners(x: number, y: number, halfW: number): [Vec2, Vec2, Vec2, Vec2] {
    const c = Math.cos(this.nibAngleRad);
    const s = Math.sin(this.nibAngleRad);
    const t = 5.5;
    const ux = c * halfW;
    const uy = s * halfW;
    const vx = -s * t;
    const vy = c * t;
    return [
      { x: x - ux - vx, y: y - uy - vy },
      { x: x + ux - vx, y: y + uy - vy },
      { x: x + ux + vx, y: y + uy + vy },
      { x: x - ux + vx, y: y - uy + vy },
    ];
  }

  private renderBroadNibTrajectory(
    ctx: CanvasRenderingContext2D,
    glyph: GlyphMaster,
    tf: { scale: number; offsetX: number; offsetY: number }
  ): void {
    const samples = this.getNibSamples(glyph);
    if (samples.length < 2) return;

    const strokeDur = 4.6;
    const tRaw = Math.min(1, this.penClock / strokeDur);
    // Smooth ease across whole trajectory
    const progress = tRaw;
    const maxIdx = Math.max(1, Math.min(samples.length - 1, Math.floor(progress * (samples.length - 1))));

    // Draw dashed centerline guides for full skeleton
    ctx.save();
    ctx.strokeStyle = 'rgba(26, 69, 184, 0.25)';
    ctx.lineWidth = 1.1 / tf.scale;
    ctx.setLineDash([6, 6]);
    for (const stroke of glyph.calligraphyStrokes) {
      if (stroke.segments.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke.segments[0].p0.x, stroke.segments[0].p0.y);
      for (const seg of stroke.segments) {
        ctx.bezierCurveTo(seg.c1.x, seg.c1.y, seg.c2.x, seg.c2.y, seg.p1.x, seg.p1.y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw swept 30° broad-nib ink ribbon up to current pen position
    ctx.fillStyle = this.mode === 'riso' ? 'rgba(217, 56, 30, 0.42)' : 'rgba(26, 69, 184, 0.32)';
    for (let i = 1; i <= maxIdx; i++) {
      const a = samples[i - 1];
      const b = samples[i];
      if (a.strokeIndex !== b.strokeIndex) continue;
      const hull = buildHull([
        ...this.getChiselCorners(a.x, a.y, a.halfW),
        ...this.getChiselCorners(b.x, b.y, b.halfW),
      ]);
      if (hull.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(hull[0].x, hull[0].y);
      for (let k = 1; k < hull.length; k++) ctx.lineTo(hull[k].x, hull[k].y);
      ctx.closePath();
      ctx.fill();
    }

    // Draw active 30° Broad-Nib Fountain Pen Tip at current position
    const tip = samples[maxIdx];
    ctx.save();
    ctx.translate(tip.x, tip.y);

    // Subtle cobalt 30° nib angle protractor line
    const cosA = Math.cos(this.nibAngleRad);
    const sinA = Math.sin(this.nibAngleRad);
    ctx.strokeStyle = '#D9381E';
    ctx.lineWidth = 2.4 / tf.scale;
    ctx.beginPath();
    ctx.moveTo(-cosA * tip.halfW, -sinA * tip.halfW);
    ctx.lineTo(cosA * tip.halfW, sinA * tip.halfW);
    ctx.stroke();

    // Horizontal reference dashed tick & 30° label
    ctx.strokeStyle = 'rgba(26, 69, 184, 0.65)';
    ctx.lineWidth = 1 / tf.scale;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(-tip.halfW * 1.35, 0);
    ctx.lineTo(tip.halfW * 1.35, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Stylized Fountain Pen Nib pointing into contact chisel edge (angled 30°)
    ctx.save();
    ctx.rotate(this.nibAngleRad);
    const nibBodyH = 148;
    const nibShankW = tip.halfW * 1.15;

    ctx.fillStyle = '#FAF8F3';
    ctx.strokeStyle = '#141311';
    ctx.lineWidth = 1.6 / tf.scale;
    ctx.beginPath();
    ctx.moveTo(-tip.halfW, 0);
    ctx.lineTo(tip.halfW, 0);
    ctx.lineTo(nibShankW, -nibBodyH * 0.48);
    ctx.lineTo(tip.halfW * 0.72, -nibBodyH);
    ctx.lineTo(-tip.halfW * 0.72, -nibBodyH);
    ctx.lineTo(-nibShankW, -nibBodyH * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Nib ink slit & breather hole
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -nibBodyH * 0.52);
    ctx.stroke();

    ctx.fillStyle = '#1A45B8';
    ctx.beginPath();
    ctx.arc(0, -nibBodyH * 0.52, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Telemetry label beside pen nib
    ctx.fillStyle = '#1A45B8';
    ctx.font = `700 ${Math.round(9 / tf.scale)}px monospace`;
    ctx.fillText(`30° NIB · STROKE ${tip.strokeWidthU}u`, tip.halfW + 18 / tf.scale, -14 / tf.scale);

    ctx.restore();
    ctx.restore();
  }

  private renderFrame(): void {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const glyph = GLYPH_MASTERS[this.glyphId];
    const m = this.morph;

    const inkAlpha = this.penPlaying
      ? Math.max(0.10, 0.28 - m * 0.16)
      : Math.max(0.11, 0.96 - m * 0.84);
    const handleT = Math.max(0, Math.min(1, (m - 0.10) / 0.40));
    const opticalT = Math.max(0, Math.min(1, (m - 0.25) / 0.42));
    const combT = Math.max(0, Math.min(1, (m - 0.52) / 0.46));

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(20, 19, 17, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 12, W - 28, H - 52);

    ctx.fillStyle = '#5A554E';
    ctx.font = '700 8.5px monospace';
    ctx.fillText(`GRAVITAS SERIF · ${glyph.subtitle}`, 24, 28);
    ctx.textAlign = 'right';
    ctx.fillText(glyph.overshootNote, W - 24, 28);
    ctx.textAlign = 'left';

    const tf = this.getGlyphTransform();
    ctx.save();
    ctx.translate(tf.offsetX, tf.offsetY);
    ctx.scale(tf.scale, tf.scale);

    // 1. Nine-Palace / Optical Stress Axis / 0.8% Overshoot Metrics
    if (opticalT > 0.01) {
      ctx.save();
      ctx.globalAlpha = opticalT;

      if (glyph.isNinePalace) {
        ctx.strokeStyle = 'rgba(26, 69, 184, 0.34)';
        ctx.lineWidth = 1.6 / tf.scale;
        ctx.strokeRect(150, 150, 700, 700);
        ctx.setLineDash([8, 8]);
        for (const offset of [383, 617]) {
          ctx.beginPath();
          ctx.moveTo(offset, 150);
          ctx.lineTo(offset, 850);
          ctx.moveTo(150, offset);
          ctx.lineTo(850, offset);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      for (const line of glyph.metrics) {
        ctx.strokeStyle =
          line.tone === 'vermilion'
            ? 'rgba(217, 56, 30, 0.72)'
            : line.tone === 'cobalt'
              ? 'rgba(26, 69, 184, 0.64)'
              : 'rgba(20, 19, 17, 0.22)';
        ctx.lineWidth = (line.tone === 'vermilion' ? 1.5 : 1.1) / tf.scale;
        ctx.setLineDash(line.dashed ? [10, 7] : []);
        ctx.beginPath();
        ctx.moveTo(60, line.y);
        ctx.lineTo(940, line.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle =
          line.tone === 'vermilion'
            ? '#D9381E'
            : line.tone === 'cobalt'
              ? '#1A45B8'
              : '#766F65';
        ctx.font = `700 ${Math.round(8.5 / tf.scale)}px monospace`;
        ctx.fillText(line.label, 948, line.y + 4 / tf.scale);
      }

      if (glyph.opticalAxisDeg !== 0) {
        const rad = (glyph.opticalAxisDeg * Math.PI) / 180;
        const dx = Math.sin(rad) * 340;
        const dy = Math.cos(rad) * 340;
        ctx.strokeStyle = 'rgba(26, 69, 184, 0.55)';
        ctx.lineWidth = 1.4 / tf.scale;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(glyph.opticalAxisOrigin.x - dx, glyph.opticalAxisOrigin.y - dy);
        ctx.lineTo(glyph.opticalAxisOrigin.x + dx, glyph.opticalAxisOrigin.y + dy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    }

    // 2. Riso Dual-Plate Separation
    if (this.mode === 'riso') {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.translate(-9, 6);
      ctx.fillStyle = 'rgba(26, 69, 184, 0.72)';
      this.traceGlyphPath(ctx, glyph);
      ctx.fill('evenodd');

      ctx.translate(18, -12);
      ctx.fillStyle = 'rgba(217, 56, 30, 0.72)';
      this.traceGlyphPath(ctx, glyph);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // 3. Primary Ink Fill + Bezier Skeleton Outline
    ctx.save();
    ctx.fillStyle = `rgba(20, 19, 17, ${inkAlpha.toFixed(3)})`;
    this.traceGlyphPath(ctx, glyph);
    ctx.fill('evenodd');

    if (m > 0.04 || this.penPlaying) {
      ctx.strokeStyle = `rgba(20, 19, 17, ${Math.min(0.88, 0.34 + m * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.5 / tf.scale;
      this.traceGlyphPath(ctx, glyph);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Live 30° Broad-Nib Pen Trajectory Demo
    if (this.penPlaying) {
      this.renderBroadNibTrajectory(ctx, glyph, tf);
    }

    // 5. Analytical Curvature Comb
    if (combT > 0.01) {
      ctx.save();
      ctx.globalAlpha = combT;
      const combGain = 4200 * combT;
      const maxNeedle = 115;

      for (const contour of glyph.contours) {
        for (const seg of contour.segments) {
          const samples = sampleSegmentCurvature(seg, 16);
          if (samples.length < 2) continue;

          ctx.strokeStyle = 'rgba(217, 56, 30, 0.56)';
          ctx.lineWidth = 0.9 / tf.scale;
          ctx.beginPath();
          const tips: Vec2[] = [];
          for (const s of samples) {
            const len = Math.max(-maxNeedle, Math.min(maxNeedle, s.curvature * combGain));
            const tx = s.point.x + s.normal.x * len;
            const ty = s.point.y + s.normal.y * len;
            tips.push({ x: tx, y: ty });
            ctx.moveTo(s.point.x, s.point.y);
            ctx.lineTo(tx, ty);
          }
          ctx.stroke();

          ctx.strokeStyle = 'rgba(217, 56, 30, 0.90)';
          ctx.lineWidth = 1.35 / tf.scale;
          ctx.beginPath();
          ctx.moveTo(tips[0].x, tips[0].y);
          for (let i = 1; i < tips.length; i++) ctx.lineTo(tips[i].x, tips[i].y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 6. On-Curve Anchors & Tangent Handles
    let nearestAnchor: { pt: Vec2; c1: Vec2; c2: Vec2; dist: number; smooth: boolean } | null = null;
    if (handleT > 0.01) {
      ctx.save();
      ctx.globalAlpha = handleT;
      const stemW = 1.05 / tf.scale;
      const onSize = (4.2 * (0.4 + 0.6 * handleT)) / tf.scale;
      const offR = (3.3 * (0.4 + 0.6 * handleT)) / tf.scale;

      for (const contour of glyph.contours) {
        for (const seg of contour.segments) {
          const isLineLike =
            Math.hypot(seg.c1.x - (seg.p0.x + (seg.p1.x - seg.p0.x) / 3), seg.c1.y - (seg.p0.y + (seg.p1.y - seg.p0.y) / 3)) < 1.5;

          if (!isLineLike) {
            const c1x = seg.p0.x + (seg.c1.x - seg.p0.x) * handleT;
            const c1y = seg.p0.y + (seg.c1.y - seg.p0.y) * handleT;
            const c2x = seg.p1.x + (seg.c2.x - seg.p1.x) * handleT;
            const c2y = seg.p1.y + (seg.c2.y - seg.p1.y) * handleT;

            ctx.strokeStyle = 'rgba(26, 69, 184, 0.72)';
            ctx.lineWidth = stemW;
            ctx.beginPath();
            ctx.moveTo(seg.p0.x, seg.p0.y);
            ctx.lineTo(c1x, c1y);
            ctx.moveTo(seg.p1.x, seg.p1.y);
            ctx.lineTo(c2x, c2y);
            ctx.stroke();

            ctx.fillStyle = '#FAF8F3';
            ctx.strokeStyle = '#1A45B8';
            ctx.lineWidth = 1.3 / tf.scale;
            for (const cp of [{ x: c1x, y: c1y }, { x: c2x, y: c2y }]) {
              ctx.beginPath();
              ctx.arc(cp.x, cp.y, offR, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }

          if (this.pointerGlyph) {
            const d = Math.hypot(seg.p0.x - this.pointerGlyph.x, seg.p0.y - this.pointerGlyph.y);
            if (!nearestAnchor || d < nearestAnchor.dist) {
              nearestAnchor = {
                pt: seg.p0,
                c1: seg.c1,
                c2: seg.c2,
                dist: d,
                smooth: seg.smoothStart,
              };
            }
          }

          ctx.fillStyle = seg.smoothStart ? '#FAF8F3' : '#141311';
          ctx.strokeStyle = '#141311';
          ctx.lineWidth = 1.4 / tf.scale;
          if (seg.smoothStart) {
            ctx.beginPath();
            ctx.arc(seg.p0.x, seg.p0.y, onSize * 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillRect(seg.p0.x - onSize, seg.p0.y - onSize, onSize * 2, onSize * 2);
          }

          if (combT > 0.5 && !isLineLike) {
            const mid = evalCubic(seg, 0.5);
            ctx.fillStyle = 'rgba(217, 56, 30, 0.65)';
            ctx.beginPath();
            ctx.arc(mid.x, mid.y, 1.8 / tf.scale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (nearestAnchor && nearestAnchor.dist < 90) {
        const a = nearestAnchor;
        ctx.strokeStyle = '#D9381E';
        ctx.lineWidth = 1.8 / tf.scale;
        ctx.beginPath();
        ctx.arc(a.pt.x, a.pt.y, 14 / tf.scale, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#D9381E';
        ctx.font = `700 ${Math.round(9 / tf.scale)}px monospace`;
        ctx.fillText(
          `NODE (${Math.round(a.pt.x)}, ${Math.round(a.pt.y)}) · ${a.smooth ? 'G2 SMOOTH' : 'CORNER'}`,
          a.pt.x + 18 / tf.scale,
          a.pt.y - 10 / tf.scale
        );
      }

      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  public destroy(): void {
    this.stopLoop();
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    this.ro.disconnect();
  }
}

/* ==========================================================================
   5. FACTORY
   ========================================================================== */

export function createCaseInteractiveStage(
  host: HTMLElement,
  kind: CaseVisualKind
): CaseInteractiveStage {
  switch (kind) {
    case 'monolith':
      return new MonolithBookCurlStage(host, renderMonolithSvg());
    case 'koto':
      return new KotoInkBleedStage(host);
    case 'sona':
      return new SonaRisographStage(host);
    case 'gravitas-serif':
      return new GravitasBezierAnatomyStage(host);
  }
}
