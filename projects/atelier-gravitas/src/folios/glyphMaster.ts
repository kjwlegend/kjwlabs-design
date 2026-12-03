/**
 * Foundry-grade cubic Bezier glyph masters and analytical differential geometry
 * for Case 04 (GRAVITAS SERIF) live Bezier & optical compensation engine.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface CubicSegment {
  p0: Vec2;
  c1: Vec2;
  c2: Vec2;
  p1: Vec2;
  smoothStart: boolean;
}

export interface GlyphContour {
  segments: CubicSegment[];
}

export interface GlyphMetricLine {
  y: number;
  label: string;
  tone: 'vermilion' | 'cobalt' | 'muted';
  dashed?: boolean;
}

export interface CalligraphyStroke {
  name: string;
  segments: CubicSegment[];
  nibScale?: number;
}

export interface GlyphMaster {
  id: 'G' | 'a' | '永';
  label: string;
  subtitle: string;
  contours: GlyphContour[];
  calligraphyStrokes: CalligraphyStroke[];
  metrics: GlyphMetricLine[];
  opticalAxisDeg: number;
  opticalAxisOrigin: Vec2;
  overshootNote: string;
  isNinePalace?: boolean;
}

type PathCmd =
  | { type: 'M'; p: Vec2 }
  | { type: 'L'; p: Vec2; smooth?: boolean }
  | { type: 'C'; c1: Vec2; c2: Vec2; p: Vec2; smooth?: boolean };

function buildContour(cmds: PathCmd[]): GlyphContour {
  const segments: CubicSegment[] = [];
  let start: Vec2 = { x: 0, y: 0 };
  let curr: Vec2 = { x: 0, y: 0 };

  for (const cmd of cmds) {
    if (cmd.type === 'M') {
      start = cmd.p;
      curr = cmd.p;
    } else if (cmd.type === 'L') {
      const p1 = cmd.p;
      segments.push({
        p0: curr,
        c1: {
          x: curr.x + (p1.x - curr.x) / 3,
          y: curr.y + (p1.y - curr.y) / 3,
        },
        c2: {
          x: curr.x + ((p1.x - curr.x) * 2) / 3,
          y: curr.y + ((p1.y - curr.y) * 2) / 3,
        },
        p1,
        smoothStart: Boolean(cmd.smooth),
      });
      curr = p1;
    } else if (cmd.type === 'C') {
      segments.push({
        p0: curr,
        c1: cmd.c1,
        c2: cmd.c2,
        p1: cmd.p,
        smoothStart: Boolean(cmd.smooth),
      });
      curr = cmd.p;
    }
  }

  // Close contour if needed
  if (Math.hypot(curr.x - start.x, curr.y - start.y) > 0.5) {
    segments.push({
      p0: curr,
      c1: {
        x: curr.x + (start.x - curr.x) / 3,
        y: curr.y + (start.y - curr.y) / 3,
      },
      c2: {
        x: curr.x + ((start.x - curr.x) * 2) / 3,
        y: curr.y + ((start.y - curr.y) * 2) / 3,
      },
      p1: start,
      smoothStart: false,
    });
  }

  return { segments };
}

function buildOpenStroke(name: string, cmds: PathCmd[], nibScale = 1.0): CalligraphyStroke {
  const segments: CubicSegment[] = [];
  let curr: Vec2 = { x: 0, y: 0 };

  for (const cmd of cmds) {
    if (cmd.type === 'M') {
      curr = cmd.p;
    } else if (cmd.type === 'L') {
      const p1 = cmd.p;
      segments.push({
        p0: curr,
        c1: {
          x: curr.x + (p1.x - curr.x) / 3,
          y: curr.y + (p1.y - curr.y) / 3,
        },
        c2: {
          x: curr.x + ((p1.x - curr.x) * 2) / 3,
          y: curr.y + ((p1.y - curr.y) * 2) / 3,
        },
        p1,
        smoothStart: Boolean(cmd.smooth),
      });
      curr = p1;
    } else if (cmd.type === 'C') {
      segments.push({
        p0: curr,
        c1: cmd.c1,
        c2: cmd.c2,
        p1: cmd.p,
        smoothStart: Boolean(cmd.smooth),
      });
      curr = cmd.p;
    }
  }

  return { name, segments, nibScale };
}

export function evalCubic(seg: CubicSegment, t: number): Vec2 {
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  const a = u2 * u;
  const b = 3 * u2 * t;
  const c = 3 * u * t2;
  const d = t2 * t;
  return {
    x: a * seg.p0.x + b * seg.c1.x + c * seg.c2.x + d * seg.p1.x,
    y: a * seg.p0.y + b * seg.c1.y + c * seg.c2.y + d * seg.p1.y,
  };
}

export function evalCubicDeriv(seg: CubicSegment, t: number): Vec2 {
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  return {
    x:
      3 * u2 * (seg.c1.x - seg.p0.x) +
      6 * u * t * (seg.c2.x - seg.c1.x) +
      3 * t2 * (seg.p1.x - seg.c2.x),
    y:
      3 * u2 * (seg.c1.y - seg.p0.y) +
      6 * u * t * (seg.c2.y - seg.c1.y) +
      3 * t2 * (seg.p1.y - seg.c2.y),
  };
}

export function evalCubicSecondDeriv(seg: CubicSegment, t: number): Vec2 {
  const u = 1 - t;
  return {
    x: 6 * u * (seg.c2.x - 2 * seg.c1.x + seg.p0.x) + 6 * t * (seg.p1.x - 2 * seg.c2.x + seg.c1.x),
    y: 6 * u * (seg.c2.y - 2 * seg.c1.y + seg.p0.y) + 6 * t * (seg.p1.y - 2 * seg.c2.y + seg.c1.y),
  };
}

export interface CurvatureSample {
  point: Vec2;
  normal: Vec2;
  curvature: number;
}

/**
 * Evaluates exact signed curvature kappa(t) = (x'y'' - y'x'') / (x'^2 + y'^2)^(3/2)
 * and outward unit normal along a cubic Bezier segment.
 */
export function sampleSegmentCurvature(seg: CubicSegment, steps = 18): CurvatureSample[] {
  const out: CurvatureSample[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = evalCubic(seg, t);
    const d1 = evalCubicDeriv(seg, t);
    const d2 = evalCubicSecondDeriv(seg, t);
    const speedSq = d1.x * d1.x + d1.y * d1.y;
    const speed = Math.sqrt(speedSq);
    if (speed < 1e-3) continue;

    // Outward normal for clockwise Y-down contour
    const nx = d1.y / speed;
    const ny = -d1.x / speed;
    const cross = d1.x * d2.y - d1.y * d2.x;
    const kappa = cross / Math.max(speedSq * speed, 1e-4);

    out.push({
      point,
      normal: { x: nx, y: ny },
      curvature: kappa,
    });
  }
  return out;
}

const GLYPH_G: GlyphMaster = {
  id: 'G',
  label: 'G',
  subtitle: 'LATIN CAP · HIGH-CONTRAST SERIF',
  opticalAxisDeg: -8,
  opticalAxisOrigin: { x: 486, y: 470 },
  overshootNote: '+0.8% BOWL OVERSHOOT (CAP 170 / BASE 770)',
  metrics: [
    { y: 162, label: 'OVERSHOOT +0.8%', tone: 'cobalt', dashed: true },
    { y: 170, label: 'CAP HEIGHT', tone: 'vermilion' },
    { y: 380, label: 'X-HEIGHT', tone: 'muted', dashed: true },
    { y: 500, label: 'OPTICAL BAR', tone: 'cobalt', dashed: true },
    { y: 770, label: 'BASELINE', tone: 'vermilion' },
    { y: 778, label: 'OVERSHOOT -0.8%', tone: 'cobalt', dashed: true },
  ],
  contours: [
    buildContour([
      { type: 'M', p: { x: 515, y: 162 } },
      { type: 'C', c1: { x: 616, y: 162 }, c2: { x: 706, y: 204 }, p: { x: 718, y: 288 }, smooth: true },
      { type: 'C', c1: { x: 724, y: 318 }, c2: { x: 706, y: 334 }, p: { x: 682, y: 334 }, smooth: true },
      { type: 'C', c1: { x: 656, y: 334 }, c2: { x: 638, y: 316 }, p: { x: 638, y: 284 }, smooth: true },
      { type: 'C', c1: { x: 638, y: 230 }, c2: { x: 590, y: 192 }, p: { x: 518, y: 192 }, smooth: true },
      { type: 'C', c1: { x: 394, y: 192 }, c2: { x: 326, y: 300 }, p: { x: 326, y: 470 }, smooth: true },
      { type: 'C', c1: { x: 326, y: 644 }, c2: { x: 404, y: 746 }, p: { x: 538, y: 746 }, smooth: true },
      { type: 'C', c1: { x: 626, y: 746 }, c2: { x: 668, y: 704 }, p: { x: 668, y: 636 }, smooth: true },
      { type: 'L', p: { x: 668, y: 534 }, smooth: false },
      { type: 'C', c1: { x: 668, y: 524 }, c2: { x: 660, y: 520 }, p: { x: 646, y: 520 }, smooth: false },
      { type: 'L', p: { x: 562, y: 520 }, smooth: false },
      { type: 'L', p: { x: 562, y: 494 }, smooth: false },
      { type: 'L', p: { x: 802, y: 494 }, smooth: false },
      { type: 'L', p: { x: 802, y: 520 }, smooth: false },
      { type: 'L', p: { x: 766, y: 520 }, smooth: false },
      { type: 'C', c1: { x: 752, y: 520 }, c2: { x: 746, y: 534 }, p: { x: 746, y: 564 }, smooth: false },
      { type: 'L', p: { x: 746, y: 652 }, smooth: false },
      { type: 'C', c1: { x: 746, y: 736 }, c2: { x: 646, y: 778 }, p: { x: 518, y: 778 }, smooth: true },
      { type: 'C', c1: { x: 328, y: 778 }, c2: { x: 214, y: 654 }, p: { x: 214, y: 470 }, smooth: true },
      { type: 'C', c1: { x: 214, y: 286 }, c2: { x: 330, y: 162 }, p: { x: 515, y: 162 }, smooth: true },
    ]),
  ],
  calligraphyStrokes: [
    buildOpenStroke('PRIMARY BOWL', [
      { type: 'M', p: { x: 676, y: 286 } },
      { type: 'C', c1: { x: 658, y: 204 }, c2: { x: 594, y: 177 }, p: { x: 516, y: 177 } },
      { type: 'C', c1: { x: 362, y: 177 }, c2: { x: 270, y: 294 }, p: { x: 270, y: 470 } },
      { type: 'C', c1: { x: 270, y: 648 }, c2: { x: 366, y: 762 }, p: { x: 528, y: 762 } },
      { type: 'C', c1: { x: 642, y: 762 }, c2: { x: 707, y: 712 }, p: { x: 707, y: 636 } },
      { type: 'L', p: { x: 707, y: 516 } },
    ], 1.02),
    buildOpenStroke('OPTICAL CROSSBAR', [
      { type: 'M', p: { x: 572, y: 507 } },
      { type: 'L', p: { x: 794, y: 507 } },
    ], 0.85),
  ],
};

const GLYPH_A: GlyphMaster = {
  id: 'a',
  label: 'a',
  subtitle: 'DOUBLE-STORY LOWERCASE · OPTICAL AXIS',
  opticalAxisDeg: 11,
  opticalAxisOrigin: { x: 470, y: 615 },
  overshootNote: '+0.8% X-HEIGHT & BASELINE OVERSHOOT (352 / 778)',
  metrics: [
    { y: 170, label: 'CAP HEIGHT', tone: 'muted', dashed: true },
    { y: 352, label: 'OVERSHOOT +0.8%', tone: 'cobalt', dashed: true },
    { y: 360, label: 'X-HEIGHT', tone: 'vermilion' },
    { y: 532, label: 'WAIST JUNCTION', tone: 'cobalt', dashed: true },
    { y: 770, label: 'BASELINE', tone: 'vermilion' },
    { y: 778, label: 'OVERSHOOT -0.8%', tone: 'cobalt', dashed: true },
  ],
  contours: [
    // Outer contour
    buildContour([
      { type: 'M', p: { x: 492, y: 352 } },
      { type: 'C', c1: { x: 612, y: 352 }, c2: { x: 682, y: 408 }, p: { x: 682, y: 504 }, smooth: true },
      { type: 'L', p: { x: 682, y: 696 }, smooth: false },
      { type: 'C', c1: { x: 682, y: 736 }, c2: { x: 702, y: 750 }, p: { x: 730, y: 744 }, smooth: false },
      { type: 'C', c1: { x: 748, y: 740 }, c2: { x: 762, y: 726 }, p: { x: 772, y: 710 }, smooth: false },
      { type: 'C', c1: { x: 762, y: 758 }, c2: { x: 714, y: 778 }, p: { x: 664, y: 778 }, smooth: false },
      { type: 'C', c1: { x: 616, y: 778 }, c2: { x: 590, y: 754 }, p: { x: 584, y: 714 }, smooth: false },
      { type: 'C', c1: { x: 536, y: 760 }, c2: { x: 472, y: 778 }, p: { x: 402, y: 778 }, smooth: false },
      { type: 'C', c1: { x: 294, y: 778 }, c2: { x: 234, y: 718 }, p: { x: 234, y: 646 }, smooth: true },
      { type: 'C', c1: { x: 234, y: 576 }, c2: { x: 300, y: 540 }, p: { x: 428, y: 524 }, smooth: true },
      { type: 'C', c1: { x: 508, y: 514 }, c2: { x: 558, y: 504 }, p: { x: 582, y: 488 }, smooth: false },
      { type: 'L', p: { x: 582, y: 468 }, smooth: false },
      { type: 'C', c1: { x: 582, y: 406 }, c2: { x: 542, y: 380 }, p: { x: 476, y: 380 }, smooth: true },
      { type: 'C', c1: { x: 416, y: 380 }, c2: { x: 378, y: 404 }, p: { x: 368, y: 444 }, smooth: true },
      { type: 'C', c1: { x: 360, y: 478 }, c2: { x: 326, y: 494 }, p: { x: 294, y: 468 }, smooth: true },
      { type: 'C', c1: { x: 272, y: 448 }, c2: { x: 274, y: 404 }, p: { x: 318, y: 376 }, smooth: true },
      { type: 'C', c1: { x: 368, y: 348 }, c2: { x: 444, y: 352 }, p: { x: 492, y: 352 }, smooth: true },
    ]),
    // Inner bowl counter (counter-clockwise for valid nonzero/evenodd fill & inward hole normals)
    buildContour([
      { type: 'M', p: { x: 582, y: 520 } },
      { type: 'C', c1: { x: 542, y: 536 }, c2: { x: 476, y: 544 }, p: { x: 424, y: 554 }, smooth: false },
      { type: 'C', c1: { x: 348, y: 568 }, c2: { x: 324, y: 602 }, p: { x: 324, y: 648 }, smooth: true },
      { type: 'C', c1: { x: 324, y: 708 }, c2: { x: 366, y: 744 }, p: { x: 436, y: 744 }, smooth: true },
      { type: 'C', c1: { x: 504, y: 744 }, c2: { x: 556, y: 710 }, p: { x: 582, y: 666 }, smooth: true },
      { type: 'L', p: { x: 582, y: 520 }, smooth: false },
    ]),
  ],
  calligraphyStrokes: [
    buildOpenStroke('ARCH & STEM', [
      { type: 'M', p: { x: 322, y: 432 } },
      { type: 'C', c1: { x: 348, y: 382 }, c2: { x: 414, y: 366 }, p: { x: 484, y: 366 } },
      { type: 'C', c1: { x: 584, y: 366 }, c2: { x: 632, y: 410 }, p: { x: 632, y: 496 } },
      { type: 'L', p: { x: 632, y: 718 } },
      { type: 'C', c1: { x: 632, y: 756 }, c2: { x: 668, y: 764 }, p: { x: 748, y: 728 } },
    ], 0.96),
    buildOpenStroke('LOWER BOWL', [
      { type: 'M', p: { x: 618, y: 506 } },
      { type: 'C', c1: { x: 546, y: 526 }, c2: { x: 454, y: 534 }, p: { x: 418, y: 542 } },
      { type: 'C', c1: { x: 320, y: 560 }, c2: { x: 279, y: 594 }, p: { x: 279, y: 647 } },
      { type: 'C', c1: { x: 279, y: 714 }, c2: { x: 334, y: 761 }, p: { x: 420, y: 761 } },
      { type: 'C', c1: { x: 504, y: 761 }, c2: { x: 574, y: 728 }, p: { x: 614, y: 682 } },
    ], 0.92),
  ],
};

const GLYPH_YONG: GlyphMaster = {
  id: '永',
  label: '永',
  subtitle: 'SONGTI ARCHETYPE · NINE-PALACE & BRACKET CURVATURE',
  opticalAxisDeg: 0,
  opticalAxisOrigin: { x: 500, y: 500 },
  overshootNote: 'CHINESE CENTER-GRAVITY & TRIANGULAR SONGTI TERMINALS',
  isNinePalace: true,
  metrics: [
    { y: 168, label: 'EM TOP', tone: 'vermilion' },
    { y: 380, label: 'MIDDLE AXIS', tone: 'cobalt', dashed: true },
    { y: 500, label: 'OPTICAL CENTER', tone: 'muted', dashed: true },
    { y: 842, label: 'EM BOTTOM', tone: 'vermilion' },
  ],
  contours: [
    // 1. Top Dot (点)
    buildContour([
      { type: 'M', p: { x: 454, y: 170 } },
      { type: 'C', c1: { x: 498, y: 190 }, c2: { x: 542, y: 222 }, p: { x: 562, y: 262 }, smooth: true },
      { type: 'C', c1: { x: 572, y: 282 }, c2: { x: 544, y: 298 }, p: { x: 516, y: 284 }, smooth: true },
      { type: 'C', c1: { x: 492, y: 270 }, c2: { x: 468, y: 222 }, p: { x: 446, y: 184 }, smooth: false },
      { type: 'C', c1: { x: 444, y: 174 }, c2: { x: 448, y: 168 }, p: { x: 454, y: 170 }, smooth: false },
    ]),
    // 2. Central Hooked Stem (横折钩)
    buildContour([
      { type: 'M', p: { x: 308, y: 356 } },
      { type: 'L', p: { x: 494, y: 356 }, smooth: false },
      { type: 'C', c1: { x: 522, y: 356 }, c2: { x: 542, y: 336 }, p: { x: 554, y: 326 }, smooth: false },
      { type: 'C', c1: { x: 568, y: 338 }, c2: { x: 598, y: 360 }, p: { x: 604, y: 374 }, smooth: false },
      { type: 'C', c1: { x: 578, y: 392 }, c2: { x: 566, y: 404 }, p: { x: 566, y: 432 }, smooth: false },
      { type: 'L', p: { x: 566, y: 766 }, smooth: false },
      { type: 'C', c1: { x: 566, y: 818 }, c2: { x: 534, y: 850 }, p: { x: 486, y: 858 }, smooth: true },
      { type: 'C', c1: { x: 466, y: 834 }, c2: { x: 430, y: 816 }, p: { x: 394, y: 804 }, smooth: false },
      { type: 'L', p: { x: 394, y: 794 }, smooth: false },
      { type: 'C', c1: { x: 432, y: 796 }, c2: { x: 462, y: 796 }, p: { x: 472, y: 796 }, smooth: false },
      { type: 'C', c1: { x: 488, y: 796 }, c2: { x: 496, y: 786 }, p: { x: 496, y: 762 }, smooth: false },
      { type: 'L', p: { x: 496, y: 394 }, smooth: false },
      { type: 'L', p: { x: 324, y: 394 }, smooth: false },
      { type: 'L', p: { x: 308, y: 356 }, smooth: false },
    ]),
    // 3. Left Horizontal-Sweep (横撇)
    buildContour([
      { type: 'M', p: { x: 194, y: 486 } },
      { type: 'L', p: { x: 348, y: 486 }, smooth: false },
      { type: 'C', c1: { x: 372, y: 486 }, c2: { x: 388, y: 468 }, p: { x: 402, y: 458 }, smooth: false },
      { type: 'C', c1: { x: 422, y: 474 }, c2: { x: 446, y: 492 }, p: { x: 452, y: 506 }, smooth: false },
      { type: 'C', c1: { x: 434, y: 520 }, c2: { x: 420, y: 534 }, p: { x: 406, y: 564 }, smooth: false },
      { type: 'C', c1: { x: 358, y: 662 }, c2: { x: 274, y: 748 }, p: { x: 162, y: 802 }, smooth: true },
      { type: 'L', p: { x: 156, y: 792 }, smooth: false },
      { type: 'C', c1: { x: 244, y: 726 }, c2: { x: 316, y: 632 }, p: { x: 356, y: 522 }, smooth: true },
      { type: 'L', p: { x: 212, y: 522 }, smooth: false },
      { type: 'L', p: { x: 194, y: 486 }, smooth: false },
    ]),
    // 4. Right Short Stroke (短撇)
    buildContour([
      { type: 'M', p: { x: 742, y: 372 } },
      { type: 'C', c1: { x: 768, y: 392 }, c2: { x: 794, y: 414 }, p: { x: 808, y: 434 }, smooth: false },
      { type: 'C', c1: { x: 786, y: 442 }, c2: { x: 766, y: 446 }, p: { x: 742, y: 462 }, smooth: false },
      { type: 'C', c1: { x: 694, y: 496 }, c2: { x: 642, y: 528 }, p: { x: 594, y: 548 }, smooth: true },
      { type: 'L', p: { x: 586, y: 538 }, smooth: false },
      { type: 'C', c1: { x: 648, y: 488 }, c2: { x: 702, y: 432 }, p: { x: 742, y: 372 }, smooth: true },
    ]),
    // 5. Sweeping Right Leg (捺)
    buildContour([
      { type: 'M', p: { x: 566, y: 502 } },
      { type: 'C', c1: { x: 618, y: 598 }, c2: { x: 718, y: 704 }, p: { x: 866, y: 762 }, smooth: true },
      { type: 'L', p: { x: 864, y: 772 }, smooth: false },
      { type: 'C', c1: { x: 826, y: 782 }, c2: { x: 802, y: 804 }, p: { x: 788, y: 832 }, smooth: false },
      { type: 'C', c1: { x: 688, y: 758 }, c2: { x: 604, y: 650 }, p: { x: 566, y: 548 }, smooth: true },
      { type: 'L', p: { x: 566, y: 502 }, smooth: false },
    ]),
  ],
  calligraphyStrokes: [
    buildOpenStroke('点 DOT', [
      { type: 'M', p: { x: 454, y: 178 } },
      { type: 'C', c1: { x: 492, y: 206 }, c2: { x: 526, y: 240 }, p: { x: 542, y: 272 } },
    ], 0.95),
    buildOpenStroke('横折钩 STEM', [
      { type: 'M', p: { x: 314, y: 375 } },
      { type: 'L', p: { x: 528, y: 375 } },
      { type: 'C', c1: { x: 534, y: 412 }, c2: { x: 531, y: 456 }, p: { x: 531, y: 494 } },
      { type: 'L', p: { x: 531, y: 774 } },
      { type: 'C', c1: { x: 531, y: 818 }, c2: { x: 506, y: 834 }, p: { x: 412, y: 800 } },
    ], 0.94),
    buildOpenStroke('横撇 SWEEP', [
      { type: 'M', p: { x: 202, y: 504 } },
      { type: 'L', p: { x: 404, y: 504 } },
      { type: 'C', c1: { x: 362, y: 608 }, c2: { x: 272, y: 712 }, p: { x: 166, y: 794 } },
    ], 0.88),
    buildOpenStroke('短撇 SHORT', [
      { type: 'M', p: { x: 774, y: 404 } },
      { type: 'C', c1: { x: 714, y: 456 }, c2: { x: 656, y: 502 }, p: { x: 592, y: 542 } },
    ], 0.84),
    buildOpenStroke('捺 LEG', [
      { type: 'M', p: { x: 568, y: 524 } },
      { type: 'C', c1: { x: 632, y: 636 }, c2: { x: 724, y: 734 }, p: { x: 836, y: 794 } },
    ], 1.0),
  ],
};

export const GLYPH_MASTERS: Record<GlyphMaster['id'], GlyphMaster> = {
  G: GLYPH_G,
  a: GLYPH_A,
  永: GLYPH_YONG,
};
