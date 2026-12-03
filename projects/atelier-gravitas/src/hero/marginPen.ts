import { soundEngine } from '../audio/soundEngine';

export type MarginInkTone = 'sumi' | 'vermilion' | 'cobalt';

const INK_RGB: Record<MarginInkTone, string> = {
  sumi: '20, 19, 17',
  vermilion: '217, 56, 30',
  cobalt: '26, 69, 184',
};

interface Vec2 {
  x: number;
  y: number;
}

interface NibSample {
  x: number;
  y: number;
  t: number;
  halfW: number;
}

/**
 * Hero Woodblock Capillary Ink Reveal ("雕版落墨 · 油墨入纸显影")
 * Animates wet cotton-fiber capillary spread smoothly settling into razor-sharp ink.
 */
export function playHeroInkReveal(targets: HTMLElement[]): void {
  const valid = targets.filter(Boolean);
  if (valid.length === 0) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const filterEl = document.getElementById('ink-capillary-hero');
  const blurEl = filterEl?.querySelector('feGaussianBlur');
  const dispEl = filterEl?.querySelector('feDisplacementMap');

  if (reduceMotion || !filterEl || !blurEl || !dispEl) {
    for (const el of valid) {
      el.classList.add('is-hero-ink-settled');
    }
    return;
  }

  for (const el of valid) {
    el.style.filter = 'url(#ink-capillary-hero)';
  }

  const start = performance.now();
  const duration = 960;

  const step = (now: number): void => {
    const raw = Math.min(1, (now - start) / duration);
    // Cubic ease-out: rapid initial capillary kiss, gentle dry-down settlement
    const eased = 1 - Math.pow(1 - raw, 3);
    const wet = 1 - eased;

    blurEl.setAttribute('stdDeviation', (wet * 2.5).toFixed(3));
    dispEl.setAttribute('scale', (wet * 11.5).toFixed(2));

    const alpha = Math.min(1, raw * 1.9).toFixed(3);
    const scale = (1 + wet * 0.022).toFixed(4);
    for (const el of valid) {
      el.style.opacity = alpha;
      el.style.transform = `scale(${scale})`;
    }

    if (raw < 1) {
      requestAnimationFrame(step);
    } else {
      for (const el of valid) {
        el.style.filter = '';
        el.style.opacity = '';
        el.style.transform = '';
        el.classList.add('is-hero-ink-settled');
      }
    }
  };

  requestAnimationFrame(step);
}

/**
 * 2D Convex Hull for small point clouds (<= 8 pts) via Andrew's monotone chain.
 * Ensures self-intersection-free chisel ribbon quads at any nib stroke angle.
 */
function convexHull(pts: Vec2[]): Vec2[] {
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

/**
 * Broad-Nib 30° Fountain Pen Margin Annotation Controller ("边栏试笔").
 * When closed, remains completely invisible and non-blocking (`pointer-events: none`).
 * When active, computes realistic chisel-angle width variation, entry pause ink pooling,
 * speed-driven thinning, and cotton-paper capillary edge micro-absorption.
 */
export class MarginPenController {
  private heroHost: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private nibCursorEl: HTMLElement;
  private toggleBtn: HTMLButtonElement;
  private clearBtn: HTMLButtonElement;
  private penToolsBar: HTMLElement;
  private toneBtns: NodeListOf<HTMLButtonElement>;

  private enabled = false;
  private hasInk = false;
  private drawing = false;
  private inkTone: MarginInkTone = 'sumi';

  private dpr = 1;
  private width = 0;
  private height = 0;

  // Classic 30-degree humanist italic chisel angle (-30 deg in screen Y-down)
  private readonly nibAngleRad = -Math.PI / 6;
  private readonly nibHalfThickness = 0.72;
  private readonly baseNibHalfWidth = 6.2;

  private lastRaw: Vec2 | null = null;
  private lastSample: NibSample | null = null;
  private prevControl: Vec2 | null = null;
  private smoothSpeed = 0;
  private strokeDistance = 0;

  private ro: ResizeObserver;

  private toggleIdleLabel = '✎ 边栏试笔（Broad-Nib）';

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.enabled) {
      this.setEnabled(false);
    }
  };

  constructor(
    heroHost: HTMLElement,
    canvas: HTMLCanvasElement,
    nibCursorEl: HTMLElement,
    toggleBtn: HTMLButtonElement,
    clearBtn: HTMLButtonElement,
    penToolsBar: HTMLElement,
    toneBtns: NodeListOf<HTMLButtonElement>
  ) {
    this.heroHost = heroHost;
    this.canvas = canvas;
    this.nibCursorEl = nibCursorEl;
    this.toggleBtn = toggleBtn;
    this.clearBtn = clearBtn;
    this.penToolsBar = penToolsBar;
    this.toneBtns = toneBtns;
    this.toggleIdleLabel = toggleBtn.textContent?.trim() || this.toggleIdleLabel;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('MarginPenController 2D context unavailable');
    this.ctx = ctx;

    this.resize();
    this.bindEvents();
    this.syncUI();

    window.addEventListener('keydown', this.onKeyDown);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.heroHost);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    if (this.enabled === next) return;
    this.enabled = next;
    if (!next) {
      this.drawing = false;
      this.lastRaw = null;
      this.lastSample = null;
      this.prevControl = null;
    }
    this.syncUI();
  }

  private resize(): void {
    const cssW = this.heroHost.clientWidth;
    const cssH = this.heroHost.clientHeight;
    if (cssW < 20 || cssH < 20) return;

    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.round(cssW);
    const nextH = Math.round(cssH);

    if (
      Math.abs(nextW - this.width) < 1 &&
      Math.abs(nextH - this.height) < 1 &&
      nextDpr === this.dpr
    ) {
      return;
    }

    // Preserve existing margin strokes across responsive resize
    let snapshot: HTMLCanvasElement | null = null;
    if (this.hasInk && this.canvas.width > 0 && this.canvas.height > 0) {
      snapshot = document.createElement('canvas');
      snapshot.width = this.canvas.width;
      snapshot.height = this.canvas.height;
      snapshot.getContext('2d')?.drawImage(this.canvas, 0, 0);
    }

    this.dpr = nextDpr;
    this.width = nextW;
    this.height = nextH;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);

    if (snapshot) {
      this.ctx.save();
      this.ctx.drawImage(snapshot, 0, 0, this.canvas.width, this.canvas.height);
      this.ctx.restore();
    }
  }

  private bindEvents(): void {
    this.toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setEnabled(!this.enabled);
      soundEngine.playPaperTap(this.enabled);
    });

    this.clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playPaperFold(false);
      this.clearPaper();
    });

    this.toneBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = (btn.dataset.penTone as MarginInkTone) || 'sumi';
        this.inkTone = next;
        soundEngine.playPaperTap(false);
        this.syncUI();
      });
    });

    const getLocalPos = (e: PointerEvent): Vec2 => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const moveNibCursor = (pos: Vec2): void => {
      this.nibCursorEl.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.button > 0) return;
      const pos = getLocalPos(e);
      moveNibCursor(pos);
      this.canvas.setPointerCapture(e.pointerId);
      this.drawing = true;
      this.smoothSpeed = 0;
      this.strokeDistance = 0;

      // Initial entry pause ("起笔顿挫"): full ink kiss onto cotton fibers
      const entryHalfW = this.baseNibHalfWidth * 1.14;
      const now = performance.now();
      this.lastRaw = pos;
      this.prevControl = pos;
      this.lastSample = { x: pos.x, y: pos.y, t: now, halfW: entryHalfW };

      this.stampChiselTip(pos.x, pos.y, entryHalfW, 0.94);
      this.bleedCapillarySpecks(pos.x, pos.y, entryHalfW, 3);
      this.markHasInk();
      soundEngine.playNibStroke(180);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      const pos = getLocalPos(e);
      moveNibCursor(pos);
      this.nibCursorEl.classList.add('is-visible');

      if (!this.drawing || !this.lastRaw || !this.lastSample || !this.prevControl) return;

      const now = performance.now();
      const dx = pos.x - this.lastRaw.x;
      const dy = pos.y - this.lastRaw.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.2) return;

      const dt = Math.max(0.004, (now - this.lastSample.t) / 1000);
      const instSpeed = dist / dt;
      this.smoothSpeed = this.smoothSpeed * 0.68 + instSpeed * 0.32;
      this.strokeDistance += dist;

      // Velocity-modulated ink load: slight pooling at slow entry/turn, crisp taper at speed
      const speedNorm = Math.min(1, this.smoothSpeed / 1200);
      const entryBoost = Math.exp(-this.strokeDistance / 18) * 0.14;
      const targetHalfW = this.baseNibHalfWidth * (1.06 + entryBoost - speedNorm * 0.28);

      // Quadratic midpoint smoothing between raw samples
      const mid: Vec2 = {
        x: (this.lastRaw.x + pos.x) * 0.5,
        y: (this.lastRaw.y + pos.y) * 0.5,
      };
      const steps = Math.max(2, Math.min(16, Math.ceil(dist / 2.2)));

      let prevPt = this.lastSample;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const inv = 1 - u;
        const qx = inv * inv * this.prevControl.x + 2 * inv * u * this.lastRaw.x + u * u * mid.x;
        const qy = inv * inv * this.prevControl.y + 2 * inv * u * this.lastRaw.y + u * u * mid.y;
        const hw = prevPt.halfW + (targetHalfW - prevPt.halfW) * (i / steps);

        const nextPt: NibSample = { x: qx, y: qy, t: now, halfW: hw };
        this.drawChiselRibbonSegment(prevPt, nextPt, speedNorm);
        prevPt = nextPt;
      }

      if (this.smoothSpeed < 220 && Math.random() < 0.45) {
        this.bleedCapillarySpecks(mid.x, mid.y, targetHalfW, 1);
      }

      this.prevControl = mid;
      this.lastRaw = pos;
      this.lastSample = prevPt;
      soundEngine.playNibStroke(this.smoothSpeed);
    });

    const finishStroke = (): void => {
      if (!this.drawing) return;
      this.drawing = false;

      if (this.lastSample && this.lastRaw) {
        const dx = this.lastRaw.x - this.lastSample.x;
        const dy = this.lastRaw.y - this.lastSample.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.5) {
          // Graceful exit taper ("收笔锋芒")
          const nx = dx / len;
          const ny = dy / len;
          const tailLen = Math.min(10, len * 1.4);
          const endSample: NibSample = {
            x: this.lastSample.x + nx * tailLen,
            y: this.lastSample.y + ny * tailLen,
            t: performance.now(),
            halfW: this.lastSample.halfW * 0.45,
          };
          this.drawChiselRibbonSegment(this.lastSample, endSample, 0.55);
        }
      }

      this.lastRaw = null;
      this.lastSample = null;
      this.prevControl = null;
    };

    this.canvas.addEventListener('pointerup', finishStroke);
    this.canvas.addEventListener('pointercancel', finishStroke);
    this.canvas.addEventListener('pointerleave', () => {
      this.nibCursorEl.classList.remove('is-visible');
      finishStroke();
    });
  }

  private getChiselCorners(cx: number, cy: number, halfW: number): [Vec2, Vec2, Vec2, Vec2] {
    const cosA = Math.cos(this.nibAngleRad);
    const sinA = Math.sin(this.nibAngleRad);
    const ux = cosA * halfW;
    const uy = sinA * halfW;
    const vx = -sinA * this.nibHalfThickness;
    const vy = cosA * this.nibHalfThickness;
    return [
      { x: cx - ux - vx, y: cy - uy - vy },
      { x: cx + ux - vx, y: cy + uy - vy },
      { x: cx + ux + vx, y: cy + uy + vy },
      { x: cx - ux + vx, y: cy - uy + vy },
    ];
  }

  private stampChiselTip(x: number, y: number, halfW: number, alpha: number): void {
    const ctx = this.ctx;
    const rgb = INK_RGB[this.inkTone];
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.translate(x, y);
    ctx.rotate(this.nibAngleRad);
    ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.roundRect(-halfW, -this.nibHalfThickness, halfW * 2, this.nibHalfThickness * 2, 0.8);
    ctx.fill();
    ctx.restore();
  }

  private drawChiselRibbonSegment(a: NibSample, b: NibSample, speedNorm: number): void {
    const hull = convexHull([
      ...this.getChiselCorners(a.x, a.y, a.halfW),
      ...this.getChiselCorners(b.x, b.y, b.halfW),
    ]);
    if (hull.length < 3) return;

    const rgb = INK_RGB[this.inkTone];
    const alpha = Math.max(0.76, 0.93 - speedNorm * 0.14);

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(hull[0].x, hull[0].y);
    for (let i = 1; i < hull.length; i++) {
      ctx.lineTo(hull[i].x, hull[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Subtle cotton-paper capillary wicking specks where slow ink pauses saturate fibers.
   */
  private bleedCapillarySpecks(cx: number, cy: number, halfW: number, count: number): void {
    const ctx = this.ctx;
    const rgb = INK_RGB[this.inkTone];
    const cosA = Math.cos(this.nibAngleRad);
    const sinA = Math.sin(this.nibAngleRad);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    for (let i = 0; i < count; i++) {
      const along = (Math.random() * 2 - 1) * halfW * 0.92;
      const across = (Math.random() * 2 - 1) * 2.1;
      const sx = cx + cosA * along - sinA * across;
      const sy = cy + sinA * along + cosA * across;
      const rad = 0.45 + Math.random() * 0.65;
      const alpha = 0.14 + Math.random() * 0.22;
      ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private markHasInk(): void {
    if (!this.hasInk) {
      this.hasInk = true;
      this.syncUI();
    }
  }

  public clearPaper(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.hasInk = false;
    this.syncUI();
  }

  private syncUI(): void {
    this.heroHost.classList.toggle('is-pen-active', this.enabled);
    this.canvas.classList.toggle('is-active', this.enabled);
    this.canvas.style.touchAction = this.enabled ? 'none' : 'pan-y';

    this.toggleBtn.classList.toggle('is-active', this.enabled);
    this.toggleBtn.setAttribute('aria-pressed', String(this.enabled));
    this.toggleBtn.textContent = this.enabled ? '✕ 结束试笔（ESC）' : this.toggleIdleLabel;

    this.penToolsBar.classList.toggle('is-open', this.enabled);
    this.clearBtn.classList.toggle('is-visible', this.enabled || this.hasInk);

    if (!this.enabled) {
      this.nibCursorEl.classList.remove('is-visible');
    }

    this.toneBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.penTone === this.inkTone);
    });
    this.nibCursorEl.dataset.tone = this.inkTone;
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    this.ro.disconnect();
  }
}
