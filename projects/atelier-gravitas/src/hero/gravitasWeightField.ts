import { soundEngine } from '../audio/soundEngine';

interface LetterState {
  char: 'G' | 'R' | 'A' | 'V' | 'I' | 'T' | 'S';
  advance: number;
  cx: number;
  cy: number;
  weight: number;      // [0..1] => optical weight 100..900
  targetWeight: number;
  weightVel: number;
  dropY: number;       // gravitational settle in px
}

const LETTERS: Array<{ char: LetterState['char']; advance: number }> = [
  { char: 'G', advance: 88 },
  { char: 'R', advance: 82 },
  { char: 'A', advance: 86 },
  { char: 'V', advance: 84 },
  { char: 'I', advance: 38 },
  { char: 'T', advance: 78 },
  { char: 'A', advance: 86 },
  { char: 'S', advance: 74 },
];

const TOTAL_ADVANCE = LETTERS.reduce((sum, l) => sum + l.advance, 0) + (LETTERS.length - 1) * 14;

/**
 * Kinetic Optical Weight & Gravitational Mass Engine for Spread 00 (COVER).
 * Visually unites the dual meaning of GRAVITAS:
 *   1) Physical Gravity (mass settling onto the baseline)
 *   2) Typographic Weight (continuous Didone stem modulation 100 -> 900)
 */
export class GravitasWeightField {
  private host: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private readoutWeight: HTMLElement | null;
  private readoutMass: HTMLElement | null;

  private letters: LetterState[] = [];
  private width = 900;
  private height = 260;
  private dpr = 1;

  private pointerX = -1000;
  private pointerY = -1000;
  private pointerInside = false;
  private isPressing = false;
  private active = true;
  private rafId = 0;
  private lastT = performance.now();
  private clock = 0;
  private reduceMotion: boolean;
  private ro: ResizeObserver;

  private readonly onMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerX = e.clientX - rect.left;
    this.pointerY = e.clientY - rect.top;
    this.pointerInside = true;
  };

  private readonly onDown = (e: PointerEvent): void => {
    if (e.button > 0) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerX = e.clientX - rect.left;
    this.pointerY = e.clientY - rect.top;
    this.pointerInside = true;
    this.isPressing = true;
    soundEngine.playPaperTap(true);
  };

  private readonly onUp = (): void => {
    if (!this.isPressing) return;
    this.isPressing = false;
    // Gentle spring release ripple across letters
    for (const l of this.letters) {
      l.weightVel -= 1.6 * l.weight;
    }
  };

  private readonly onLeave = (): void => {
    this.pointerInside = false;
    this.isPressing = false;
  };

  constructor(
    host: HTMLElement,
    canvas: HTMLCanvasElement,
    readoutWeight: HTMLElement | null,
    readoutMass: HTMLElement | null
  ) {
    this.host = host;
    this.canvas = canvas;
    this.readoutWeight = readoutWeight;
    this.readoutMass = readoutMass;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('GravitasWeightField 2D context unavailable');
    this.ctx = ctx;

    this.letters = LETTERS.map((spec, idx) => ({
      char: spec.char,
      advance: spec.advance,
      cx: 0,
      cy: 0,
      weight: 0.42 + Math.sin(idx * 0.65) * 0.14,
      targetWeight: 0.48,
      weightVel: 0,
      dropY: 0,
    }));

    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointerleave', this.onLeave);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.host);
    this.resize();
    this.startLoop();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.resize();
      this.startLoop();
    } else {
      this.stopLoop();
    }
  }

  private resize(): void {
    const cssW = this.canvas.clientWidth;
    const cssH = this.canvas.clientHeight;
    if (cssW < 40 || cssH < 40) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = cssW;
    this.height = cssH;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.render();
  }

  private startLoop(): void {
    if (!this.active || this.rafId) return;
    this.lastT = performance.now();
    this.rafId = requestAnimationFrame((t) => this.tick(t));
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick(now: number): void {
    if (!this.active) {
      this.rafId = 0;
      return;
    }

    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;
    this.clock += dt;

    const layout = this.computeLayout();
    let maxW = 0;
    let sumW = 0;

    for (let i = 0; i < this.letters.length; i++) {
      const l = this.letters[i];
      const box = layout.boxes[i];
      l.cx = box.x + box.w * 0.5;
      l.cy = layout.topY + layout.glyphH * 0.5;

      if (this.pointerInside) {
        const dx = this.pointerX - l.cx;
        const dy = (this.pointerY - l.cy) * 0.65;
        const dist = Math.hypot(dx, dy);
        const sigma = Math.max(95, layout.scale * 138);
        const pull = Math.exp(-(dist * dist) / (2 * sigma * sigma));
        const pressBoost = this.isPressing ? 0.34 : 0;
        l.targetWeight = Math.min(1.0, 0.14 + pull * 0.84 + pressBoost * (0.45 + 0.55 * pull));
      } else if (!this.reduceMotion) {
        // Serene slow gravitational tide across the 8 letters when idle
        const wave = 0.5 + 0.5 * Math.sin(this.clock * 0.95 - i * 0.58);
        l.targetWeight = 0.22 + wave * 0.52;
      } else {
        l.targetWeight = 0.56;
      }

      // Critically-damped spring for physical typographic mass feel
      const k = this.isPressing ? 72 : 42;
      const damp = 10.5;
      const acc = k * (l.targetWeight - l.weight) - damp * l.weightVel;
      l.weightVel += acc * dt;
      l.weight = Math.max(0.02, Math.min(1.0, l.weight + l.weightVel * dt));
      l.dropY = l.weight * Math.min(9.5, layout.scale * 6.5);

      if (l.weight > maxW) maxW = l.weight;
      sumW += l.weight;
    }

    if (this.readoutWeight && this.readoutMass) {
      const peakWeight = Math.round(100 + maxW * 800);
      const avgMass = (0.62 + (sumW / this.letters.length) * 1.68).toFixed(2);
      this.readoutWeight.textContent = `WEIGHT ${peakWeight}`;
      this.readoutMass.textContent = `MASS ${avgMass}g`;
    }

    this.render();
    this.rafId = requestAnimationFrame((t) => this.tick(t));
  }

  private computeLayout(): {
    scale: number;
    topY: number;
    glyphH: number;
    boxes: Array<{ x: number; w: number }>;
  } {
    const padX = Math.max(24, this.width * 0.045);
    const availW = Math.max(120, this.width - padX * 2);
    const availH = Math.max(80, this.height - 76);

    const scale = Math.min(availW / TOTAL_ADVANCE, availH / 108);
    const totalW = TOTAL_ADVANCE * scale;
    let cursorX = (this.width - totalW) * 0.5;
    const glyphH = 100 * scale;
    const topY = (this.height - glyphH) * 0.45;

    const boxes = this.letters.map((l) => {
      const w = l.advance * scale;
      const x = cursorX;
      cursorX += w + 14 * scale;
      return { x, w };
    });

    return { scale, topY, glyphH, boxes };
  }

  private render(): void {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const layout = this.computeLayout();

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, W, H);

    const capY = Math.round(layout.topY) + 0.5;
    const baseY = Math.round(layout.topY + layout.glyphH) + 0.5;
    const leftEdge = layout.boxes[0].x - 16;
    const rightEdge = layout.boxes[layout.boxes.length - 1].x + layout.boxes[layout.boxes.length - 1].w + 16;

    // Archival optical cap-height & baseline rules
    ctx.strokeStyle = 'rgba(20, 19, 17, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftEdge, capY);
    ctx.lineTo(rightEdge, capY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(20, 19, 17, 0.20)';
    ctx.beginPath();
    ctx.moveTo(leftEdge, baseY);
    ctx.lineTo(rightEdge, baseY);
    ctx.stroke();

    // Subtle left & right baseline registration annotations
    ctx.fillStyle = 'rgba(118, 112, 103, 0.72)';
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CAP 100%', Math.max(8, leftEdge), capY - 6);
    ctx.fillText('BASELINE 0.0', Math.max(8, leftEdge), baseY + 13);

    // Subtle gravitational cursor plumb halo (paper-clean cobalt hairline ring)
    if (this.pointerInside) {
      ctx.save();
      ctx.strokeStyle = this.isPressing ? 'rgba(217, 56, 30, 0.32)' : 'rgba(26, 69, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(this.pointerX, this.pointerY, this.isPressing ? 34 : 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Draw all 8 sculptural high-contrast parametric Didone letters
    for (let i = 0; i < this.letters.length; i++) {
      const l = this.letters[i];
      const box = layout.boxes[i];
      const yOffset = layout.topY + l.dropY;

      // Ink density deepens organically as typographic weight rises
      const inkAlpha = 0.48 + l.weight * 0.50;
      const fill = `rgba(20, 19, 17, ${inkAlpha.toFixed(3)})`;

      ctx.save();
      ctx.translate(box.x, yOffset);
      ctx.scale(layout.scale, layout.scale);
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      this.drawParametricLetter(ctx, l.char, l.weight);
      ctx.restore();

      // Individual optical weight & gravitational sink telemetry below baseline
      const wNum = Math.round(100 + l.weight * 800);
      const centerX = box.x + box.w * 0.5;
      const tickH = Math.max(2, l.dropY * 1.15);

      ctx.strokeStyle = l.weight > 0.62 ? 'rgba(217, 56, 30, 0.72)' : 'rgba(20, 19, 17, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(centerX, baseY);
      ctx.lineTo(centerX, baseY + tickH);
      ctx.stroke();

      ctx.fillStyle = l.weight > 0.68 ? '#D9381E' : 'rgba(118, 112, 103, 0.65)';
      ctx.font = '600 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(wNum), centerX, baseY + 23);
    }

    ctx.restore();
  }

  /**
   * Draws an archival Didone high-contrast glyph in [0..advance] x [0..100]
   * with continuous weight modulation w in [0..1].
   */
  private drawParametricLetter(
    ctx: CanvasRenderingContext2D,
    char: LetterState['char'],
    w: number
  ): void {
    const stem = 3.2 + w * 22.5; // vertical bold stem (3.2 -> 25.7)
    const thin = 1.9 + w * 3.1;  // horizontal hairline (1.9 -> 5.0)
    const serif = 5.5 + w * 7.5; // crisp Didone serif bracket overhang

    const drawHSerif = (cx: number, y: number, halfSpan: number): void => {
      ctx.fillRect(cx - halfSpan, y, halfSpan * 2, thin);
    };

    switch (char) {
      case 'I': {
        const cx = 19;
        ctx.fillRect(cx - stem * 0.5, 0, stem, 100);
        drawHSerif(cx, 0, stem * 0.5 + serif);
        drawHSerif(cx, 100 - thin, stem * 0.5 + serif);
        break;
      }

      case 'T': {
        const cx = 39;
        ctx.fillRect(cx - stem * 0.5, 0, stem, 100);
        ctx.fillRect(3, 0, 72, thin);
        // Hanging vertical Didone ears at top bar corners
        const earH = 12 + w * 8;
        ctx.beginPath();
        ctx.moveTo(3, 0);
        ctx.lineTo(3 + thin * 1.4, 0);
        ctx.lineTo(3 + thin * 0.4, earH);
        ctx.lineTo(2, earH);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(75, 0);
        ctx.lineTo(75 - thin * 1.4, 0);
        ctx.lineTo(75 - thin * 0.4, earH);
        ctx.lineTo(76, earH);
        ctx.closePath();
        ctx.fill();

        drawHSerif(cx, 100 - thin, stem * 0.5 + serif);
        break;
      }

      case 'A': {
        const apexX = 43;
        const leftFootX = 11;
        const rightFootX = 75;
        const thinDiag = thin * 1.25;

        // Left hairline upstroke
        ctx.beginPath();
        ctx.moveTo(leftFootX, 100);
        ctx.lineTo(leftFootX + thinDiag, 100);
        ctx.lineTo(apexX + thinDiag * 0.3, 0);
        ctx.lineTo(apexX - thinDiag * 0.7, 0);
        ctx.closePath();
        ctx.fill();

        // Right commanding thick downstroke
        ctx.beginPath();
        ctx.moveTo(apexX - thinDiag * 0.6, 0);
        ctx.lineTo(apexX + stem * 0.35, 0);
        ctx.lineTo(rightFootX, 100);
        ctx.lineTo(rightFootX - stem * 1.05, 100);
        ctx.closePath();
        ctx.fill();

        // Crossbar
        ctx.fillRect(21, 66, 42, thin);
        // Baseline serifs
        drawHSerif(leftFootX + thinDiag * 0.5, 100 - thin, serif + 2);
        drawHSerif(rightFootX - stem * 0.52, 100 - thin, stem * 0.52 + serif * 0.85);
        break;
      }

      case 'V': {
        const apexX = 42;
        const leftTopX = 9;
        const rightTopX = 75;
        const thinDiag = thin * 1.25;

        // Left thick downstroke
        ctx.beginPath();
        ctx.moveTo(leftTopX, 0);
        ctx.lineTo(leftTopX + stem * 1.04, 0);
        ctx.lineTo(apexX + thinDiag * 0.35, 100);
        ctx.lineTo(apexX - thinDiag * 0.45, 100);
        ctx.closePath();
        ctx.fill();

        // Right hairline upstroke
        ctx.beginPath();
        ctx.moveTo(apexX - thinDiag * 0.3, 100);
        ctx.lineTo(apexX + thinDiag * 0.5, 100);
        ctx.lineTo(rightTopX, 0);
        ctx.lineTo(rightTopX - thinDiag, 0);
        ctx.closePath();
        ctx.fill();

        // Cap-height serifs
        drawHSerif(leftTopX + stem * 0.52, 0, stem * 0.52 + serif * 0.85);
        drawHSerif(rightTopX - thinDiag * 0.5, 0, serif + 2);
        break;
      }

      case 'R': {
        const sx = 12;
        ctx.fillRect(sx, 0, stem, 100);
        drawHSerif(sx + stem * 0.5, 0, stem * 0.5 + serif * 0.9);
        drawHSerif(sx + stem * 0.5, 100 - thin, stem * 0.5 + serif * 0.9);

        // High-contrast upper bowl (outer & inner Bezier curves)
        const bx = sx + stem * 0.5;
        const bowlRight = 72;
        const bowlMidY = 51;
        const rightWall = stem * 0.88;

        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(44, 0);
        ctx.bezierCurveTo(64, 0, bowlRight, 9, bowlRight, 25.5);
        ctx.bezierCurveTo(bowlRight, 42, 63, bowlMidY, 44, bowlMidY);
        ctx.lineTo(bx, bowlMidY);
        ctx.lineTo(bx, bowlMidY - thin);
        ctx.lineTo(42, bowlMidY - thin);
        ctx.bezierCurveTo(54, bowlMidY - thin, bowlRight - rightWall, 39, bowlRight - rightWall, 25.5);
        ctx.bezierCurveTo(bowlRight - rightWall, 12, 54, thin, 42, thin);
        ctx.lineTo(bx, thin);
        ctx.closePath();
        ctx.fill();

        // Sweeping thick diagonal leg
        const legStartX = 40;
        const legEndX = 76;
        ctx.beginPath();
        ctx.moveTo(legStartX, bowlMidY - thin * 0.5);
        ctx.lineTo(legStartX + stem * 0.92, bowlMidY - thin * 0.5);
        ctx.bezierCurveTo(56, 65, 62, 86, legEndX, 100);
        ctx.lineTo(legEndX - stem * 0.96, 100);
        ctx.bezierCurveTo(52, 84, 48, 66, legStartX, bowlMidY - thin * 0.5);
        ctx.closePath();
        ctx.fill();

        drawHSerif(legEndX - stem * 0.42, 100 - thin, stem * 0.45 + serif * 0.75);
        break;
      }

      case 'G': {
        // High-contrast circular C-arc via dual-envelope radial sampling (exact Didone modulation)
        const cx = 44;
        const cy = 50;
        const rx = 39;
        const ry = 51.2; // +1.2% optical overshoot
        const aStart = -0.60; // upper-right terminal (~2 o'clock in Y-down)
        const aEnd = -5.80;   // lower-right join (~4 o'clock in Y-down, 298 deg sweep)
        const steps = 48;

        const outerPts: Array<[number, number]> = [];
        const innerPts: Array<[number, number]> = [];

        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const ang = aStart + u * (aEnd - aStart);
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const ox = cx + cosA * rx;
          const oy = cy + sinA * ry;

          // Modulate thickness: bold on vertical walls, razor-thin on top/bottom arches
          const thick = thin + (stem - thin) * (cosA * cosA);
          const ix = cx + cosA * Math.max(8, rx - thick);
          const iy = cy + sinA * Math.max(8, ry - thin * (0.95 + 0.35 * (cosA * cosA)));
          outerPts.push([ox, oy]);
          innerPts.push([ix, iy]);
        }

        ctx.beginPath();
        ctx.moveTo(outerPts[0][0], outerPts[0][1]);
        for (let i = 1; i < outerPts.length; i++) ctx.lineTo(outerPts[i][0], outerPts[i][1]);
        for (let i = innerPts.length - 1; i >= 0; i--) ctx.lineTo(innerPts[i][0], innerPts[i][1]);
        ctx.closePath();
        ctx.fill();

        // Top-right Didone terminal teardrop ear
        const topTip = outerPts[0];
        ctx.beginPath();
        ctx.arc(topTip[0] - stem * 0.2, topTip[1] + thin * 1.1, thin * 0.95 + w * 4.0, 0, Math.PI * 2);
        ctx.fill();

        // Right lower spur seamlessly joining curve + optical crossbar
        const spurW = stem * 0.84;
        const spurRight = outerPts[steps][0] + 1;
        const spurX = spurRight - spurW;
        ctx.fillRect(spurX, 53, spurW, 30);
        ctx.fillRect(52, 52, 34, thin);
        break;
      }

      case 'S': {
        // Sculptural Didone S-spine with razor-thin horizontal arches & bold central spine
        const spinePts: Array<[number, number]> = [];
        const segs: Array<[[number, number], [number, number], [number, number], [number, number]]> = [
          [[64, 18], [58, 2], [38, -1], [24, 5]],
          [[24, 5], [8, 12], [8, 34], [24, 43]],
          [[24, 43], [40, 52], [68, 56], [68, 76]],
          [[68, 76], [68, 96], [46, 102], [26, 98]],
          [[26, 98], [14, 95], [8, 86], [7, 76]],
        ];

        const evalB = (
          p0: [number, number],
          c1: [number, number],
          c2: [number, number],
          p1: [number, number],
          t: number
        ): [number, number] => {
          const u = 1 - t;
          return [
            u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
            u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
          ];
        };

        for (let si = 0; si < segs.length; si++) {
          const [p0, c1, c2, p1] = segs[si];
          const n = 12;
          for (let k = si === 0 ? 0 : 1; k <= n; k++) {
            spinePts.push(evalB(p0, c1, c2, p1, k / n));
          }
        }

        const leftEnv: Array<[number, number]> = [];
        const rightEnv: Array<[number, number]> = [];
        const total = spinePts.length;

        for (let i = 0; i < total; i++) {
          const prev = spinePts[Math.max(0, i - 1)];
          const next = spinePts[Math.min(total - 1, i + 1)];
          const dx = next[0] - prev[0];
          const dy = next[1] - prev[1];
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;

          const tangAngle = Math.atan2(dy, dx);
          const u = i / (total - 1);
          const verticality = Math.abs(Math.sin(tangAngle));
          const spineSwell = Math.exp(-Math.pow((u - 0.50) / 0.25, 2));
          const contrast = Math.min(1, verticality * 0.52 + spineSwell * 0.82);
          const halfT = thin * 0.5 + (stem * 0.48 - thin * 0.4) * contrast * (0.28 + 0.72 * Math.sin(u * Math.PI));

          const [px, py] = spinePts[i];
          leftEnv.push([px + nx * halfT, py + ny * halfT]);
          rightEnv.push([px - nx * halfT, py - ny * halfT]);
        }

        ctx.beginPath();
        ctx.moveTo(leftEnv[0][0], leftEnv[0][1]);
        for (let i = 1; i < leftEnv.length; i++) ctx.lineTo(leftEnv[i][0], leftEnv[i][1]);
        for (let i = rightEnv.length - 1; i >= 0; i--) ctx.lineTo(rightEnv[i][0], rightEnv[i][1]);
        ctx.closePath();
        ctx.fill();

        // Crisp upper & lower Didone vertical serif ticks
        ctx.fillRect(62, 2, thin, 18);
        ctx.fillRect(6, 74, thin, 24);
        break;
      }
    }
  }

  public destroy(): void {
    this.stopLoop();
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    this.ro.disconnect();
  }
}
