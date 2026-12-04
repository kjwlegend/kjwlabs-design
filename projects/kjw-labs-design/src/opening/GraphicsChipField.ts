import * as THREE from 'three';
import { clamp, createRand, SeededRand } from './timeline';

export const CHIP_CONSTS = {
  GZ: -14,
  CS: 1.0,
  GAP: 0.36,
  M: 0.42,
  BW: 0.38,
  RC: 0.3,
};

const ACTIVE_SPECS: { coord: [number, number]; role: string }[] = [
  { coord: [2, 0], role: 'FLUID' },
  { coord: [5, 1], role: 'OPTICS' },
  { coord: [1, 2], role: 'TYPE' },
  { coord: [3, 1], role: 'SPATIAL' },
  { coord: [6, 3], role: 'WAVE' },
  { coord: [4, 2], role: 'MOTION' },
];

export interface ChipLayout {
  portrait: boolean;
  COLS: number;
  ROWS: number;
  NCELL: number;
  gw: number;
  gh: number;
  bx: number;
  by: number;
  ox: number;
  oy: number;
  centre: (idx: number) => [number, number];
  active: number[];
  activeRoles: Record<number, string>;
  activeCentroid: [number, number];
  fitDist: (aspect: number, tanHalfFov: number) => number;
}

export function getChipLayout(aspect: number): ChipLayout {
  const portrait = aspect < 1;
  const COLS = portrait ? 4 : 8;
  const ROWS = portrait ? 8 : 4;
  const NCELL = COLS * ROWS;
  const { CS, GAP, M, BW } = CHIP_CONSTS;
  const pitch = CS + GAP;
  const half = CS / 2;
  const gw = COLS * CS + (COLS - 1) * GAP;
  const gh = ROWS * CS + (ROWS - 1) * GAP;
  const bx = gw / 2 + M;
  const by = gh / 2 + M;
  const ox = bx + BW;
  const oy = by + BW;

  const centre = (idx: number): [number, number] => [
    -gw / 2 + half + (idx % COLS) * pitch,
    gh / 2 - half - Math.floor(idx / COLS) * pitch,
  ];
  const active: number[] = [];
  const activeRoles: Record<number, string> = {};
  for (const spec of ACTIVE_SPECS) {
    const [c, r] = spec.coord;
    const id = portrait ? c * COLS + r : r * COLS + c;
    active.push(id);
    activeRoles[id] = spec.role;
  }
  const activeCentroid = active
    .map(centre)
    .reduce<[number, number]>((acc, p) => [acc[0] + p[0] / active.length, acc[1] + p[1] / active.length], [0, 0]);

  return {
    portrait,
    COLS,
    ROWS,
    NCELL,
    gw,
    gh,
    bx,
    by,
    ox,
    oy,
    centre,
    active,
    activeRoles,
    activeCentroid,
    fitDist: (a: number, tanHalfFov: number) => Math.max((oy * 1.12) / tanHalfFov, (ox * 1.05) / (tanHalfFov * a)),
  };
}

interface PerimeterSampler {
  L: number;
  at: (dist: number) => { p: [number, number]; n: [number, number] };
}

function buildRoundedRectPerimeter(hx: number, hy: number, r: number, step = 0.01): PerimeterSampler {
  const pts: [number, number][] = [];
  const line = (a: [number, number], b: [number, number]) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let i = 0; i < n; i++) {
      pts.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
    }
  };
  const arc = (cx: number, cy: number, a0: number, a1: number) => {
    const n = Math.max(6, Math.ceil((Math.abs(a1 - a0) * r) / step));
    for (let i = 0; i < n; i++) {
      const ang = a0 + ((a1 - a0) * i) / n;
      pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
    }
  };
  const HPI = Math.PI / 2;
  line([0, hy], [hx - r, hy]);
  arc(hx - r, hy - r, HPI, 0);
  line([hx, hy - r], [hx, -hy + r]);
  arc(hx - r, -hy + r, 0, -HPI);
  line([hx - r, -hy], [-hx + r, -hy]);
  arc(-hx + r, -hy + r, -HPI, -Math.PI);
  line([-hx, -hy + r], [-hx, hy - r]);
  arc(-hx + r, hy - r, Math.PI, HPI);
  line([-hx + r, hy], [0, hy]);
  pts.push([0, hy]);

  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const L = cum[cum.length - 1];

  return {
    L,
    at: (dist: number) => {
      const d = ((dist % L) + L) % L;
      let lo = 0;
      let hi = cum.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= d) lo = mid;
        else hi = mid;
      }
      const f = (d - cum[lo]) / (cum[hi] - cum[lo] || 1);
      const a = pts[lo];
      const b = pts[hi];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      return {
        p: [a[0] + dx * f, a[1] + dy * f],
        n: [-dy / len, dx / len],
      };
    },
  };
}

function roundedHalfSpan(coord: number, major: number, minor: number, r: number): number {
  const excess = Math.abs(coord) - (minor - r);
  return excess <= 0 ? major : major - r + Math.sqrt(Math.max(0, r * r - excess * excess));
}

function roundedNormal(x: number, y: number, bx: number, by: number, r: number): [number, number] {
  if (Math.abs(x) <= bx - r + 1e-6) return [0, Math.sign(y)];
  if (Math.abs(y) <= by - r + 1e-6) return [Math.sign(x), 0];
  const dx = x - Math.sign(x) * (bx - r);
  const dy = y - Math.sign(y) * (by - r);
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}

/** Procedural 2048×128 scrolling engineering telemetry band around the 32-core silicon die */
function createTelemetryBandTexture(rand: SeededRand): THREE.CanvasTexture {
  const w = 2048;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const slotW = w / 48;
  ctx.textBaseline = 'top';

  for (let i = 0; i < 48; i++) {
    const x0 = i * slotW + 2;
    const x1 = (i + 1) * slotW - 2;
    ctx.fillStyle = 'rgba(238,241,246,0.05)';
    ctx.fillRect(x0, 5, x1 - x0, h - 10);
    ctx.fillStyle = 'rgba(156,184,255,0.48)';
    ctx.fillRect(x0, 5, x1 - x0, 1);

    const kind = (rand() * 5) | 0;
    if (kind <= 1) {
      ctx.font = '8px monospace';
      for (let y = 12; y < h - 14; y += 9) {
        let str = '';
        const len = 5 + ((rand() * 8) | 0);
        for (let k = 0; k < len; k++) {
          str += '0123456789ABCDEF.:/-_=+<>#'[(rand() * 26) | 0];
        }
        ctx.fillStyle = `rgba(224,234,255,${(0.28 + rand() * 0.58).toFixed(2)})`;
        ctx.fillText(str, x0 + 3, y);
      }
    } else if (kind === 2) {
      for (let b = 0; b < 11; b++) {
        const bh = rand() * (h - 28);
        ctx.fillStyle = `rgba(164,194,255,${(0.32 + rand() * 0.5).toFixed(2)})`;
        ctx.fillRect(x0 + 3 + b * 3.4, h - 10 - bh, 2.2, bh);
      }
    } else if (kind === 3) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 6; c++) {
          if (rand() < 0.5) continue;
          ctx.fillStyle =
            rand() < 0.1
              ? 'rgba(92,133,255,0.92)'
              : `rgba(230,238,250,${(0.22 + rand() * 0.58).toFixed(2)})`;
          ctx.fillRect(x0 + 4 + c * 5.8, 12 + r * 12, 4, 7);
        }
      }
    } else {
      ctx.strokeStyle = 'rgba(182,206,255,0.68)';
      ctx.beginPath();
      for (let s = 0; s <= 28; s++) {
        const px = x0 + 3 + (s / 28) * (x1 - x0 - 6);
        const py = h * 0.5 + Math.sin(s * 0.65 + rand() * 0.8) * (h * 0.28) * rand();
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export interface GraphicsChipField {
  group: THREE.Group;
  shared: Record<string, THREE.IUniform>;
  active: number[];
  NCELL: number;
  portrait: boolean;
  activeCentroid: [number, number];
  fitDist: (aspect: number, tanHalfFov: number) => number;
  expertPoint: (cellIdx: number, rand: () => number) => THREE.Vector3;
  routeOf: (tokenIdx: number) => [number, number];
  update: (dt: number, elapsed: number, visible: boolean, actArr: number[], wakeAmt: number) => void;
  dispose: () => void;
}

export function createGraphicsChipField(aspect: number): GraphicsChipField {
  const layout = getChipLayout(aspect);
  const { portrait, COLS, ROWS, NCELL, gw, gh, bx, by, ox, oy, centre, active, activeRoles, activeCentroid, fitDist } = layout;
  const { CS, GAP, M, BW, RC, GZ } = CHIP_CONSTS;
  const pitch = CS + GAP;
  const half = CS / 2;
  const rand = createRand(74);

  const group = new THREE.Group();
  group.position.set(0, 0, GZ);

  const diag = Math.hypot(bx, by);
  const delayAt = (x: number, y: number) => (0.55 * Math.hypot(x, y)) / diag;
  const innerPerim = buildRoundedRectPerimeter(bx, by, RC);
  const outerPerim = buildRoundedRectPerimeter(ox, oy, RC + BW);

  const shared: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uReveal: { value: 0 },
    uAct: { value: Array(NCELL).fill(0) },
    uWake: { value: 0 },
    uRingRot: { value: 0 },
    uFlashU: { value: 0.5 },
    uFlashAmt: { value: 0 },
    uKick: { value: 0 },
    uLen: { value: 1.8 },
    uPerim: { value: innerPerim.L },
    uBand: { value: null },
  };

  const COL_BASE = [0.89, 0.915, 0.96];
  const COL_KLEIN = [0.36, 0.56, 1.0];
  const COL_ICE = [0.68, 0.84, 1.0];

  const attrs = {
    pos: [] as number[],
    t: [] as number[],
    d: [] as number[],
    al: [] as number[],
    c1: [] as number[],
    c2: [] as number[],
    k: [] as number[],
    x: [] as number[],
    col: [] as number[],
  };

  const pushSeg = (
    a: number[],
    b: number[],
    meta: { d: number; al: number; c1?: number; c2?: number; k: number; t0?: number; t1?: number; x0?: number; x1?: number; col?: number[] }
  ) => {
    attrs.pos.push(a[0], a[1], a[2] || 0, b[0], b[1], b[2] || 0);
    attrs.t.push(meta.t0 ?? 0, meta.t1 ?? 0);
    attrs.d.push(meta.d, meta.d);
    attrs.al.push(meta.al, meta.al);
    attrs.c1.push(meta.c1 ?? -1, meta.c1 ?? -1);
    attrs.c2.push(meta.c2 ?? -1, meta.c2 ?? -1);
    attrs.k.push(meta.k, meta.k);
    attrs.x.push(meta.x0 ?? 0, meta.x1 ?? 0);
    const c = meta.col ?? COL_BASE;
    attrs.col.push(...c, ...c);
  };

  const pushPolyline = (
    pts: number[][],
    meta: { d: number; al: number; c1?: number; c2?: number; k: number; col?: number[] }
  ) => {
    for (let i = 1; i < pts.length; i++) {
      pushSeg(pts[i - 1], pts[i], {
        ...meta,
        t0: (i - 1) / (pts.length - 1),
        t1: i / (pts.length - 1),
      });
    }
  };

  interface CellCurve {
    p0: [number, number];
    p1: [number, number];
    c: [number, number];
    cell: number;
  }

  const evalCurve = (cv: CellCurve, t: number): [number, number] => {
    const m = 1 - t;
    return [
      m * m * cv.p0[0] + 2 * m * t * cv.c[0] + t * t * cv.p1[0],
      m * m * cv.p0[1] + 2 * m * t * cv.c[1] + t * t * cv.p1[1],
    ];
  };

  const cellCurves: CellCurve[][] = [];

  for (let ci = 0; ci < NCELL; ci++) {
    const [cx, cy] = centre(ci);
    const r = half - 0.006;
    const dl = delayAt(cx, cy);
    const edgePt = (side: number): [number, number] => {
      const s = (rand() * 2 - 1) * r;
      if (side === 0) return [cx + s, cy + r];
      if (side === 1) return [cx + r, cy + s];
      if (side === 2) return [cx + s, cy - r];
      return [cx - r, cy + s];
    };

    const list: CellCurve[] = [];
    for (let k = 0; k < 56; k++) {
      const s0 = (rand() * 4) | 0;
      const s1 = (s0 + 1 + ((rand() * 3) | 0)) % 4;
      const cv: CellCurve = {
        p0: edgePt(s0),
        p1: edgePt(s1),
        c: [cx + clamp(rand.gauss() * 0.25, -0.9, 0.9) * r, cy + clamp(rand.gauss() * 0.25, -0.9, 0.9) * r],
        cell: ci,
      };
      list.push(cv);
      const al = rand() > 0.75 ? 0.05 + rand() ** 2 * 0.2 : 0.02 + rand() ** 3 * 0.12;
      const pick = rand();
      const col = pick < 0.07 ? COL_KLEIN : pick < 0.12 ? COL_ICE : COL_BASE;
      const poly: number[][] = [];
      for (let s = 0; s <= 14; s++) {
        const pt = evalCurve(cv, s / 14);
        poly.push([pt[0], pt[1], 0]);
      }
      pushPolyline(poly, { d: dl + rand() * 0.15, al, c1: ci, k: 0, col });
    }
    cellCurves.push(list);

    const step = CS / 7;
    for (let h = 1; h < 14; h++) {
      const o = -CS + h * step;
      const a0 = Math.max(-r, o - r);
      const a1 = Math.min(r, o + r);
      pushSeg([cx + a0, cy + a0 - o], [cx + a1, cy + a1 - o], { d: dl, al: 0.035, c1: ci, k: 1 });
      pushSeg([cx + a0, cy + o - a0], [cx + a1, cy + o - a1], { d: dl, al: 0.035, c1: ci, k: 1 });
    }

    const corners: [number, number][] = [
      [-half, half],
      [half, half],
      [half, -half],
      [-half, -half],
      [-half, half],
    ];
    const borderPts: number[][] = [];
    for (let e = 0; e < 4; e++) {
      for (let s = 0; s < 6; s++) {
        borderPts.push([
          cx + corners[e][0] + ((corners[e + 1][0] - corners[e][0]) * s) / 6,
          cy + corners[e][1] + ((corners[e + 1][1] - corners[e][1]) * s) / 6,
          0,
        ]);
      }
    }
    borderPts.push(borderPts[0]);
    pushPolyline(borderPts, { d: dl, al: 0.22, c1: ci, k: 2 });

    const pad = 0.05;
    const arm = 0.14;
    for (const [sx, sy] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const oxp = cx + sx * (half + pad);
      const oyp = cy + sy * (half + pad);
      pushSeg([oxp, oyp - sy * arm], [oxp, oyp], { d: dl, al: 0.55, c1: ci, k: 2 });
      pushSeg([oxp, oyp], [oxp - sx * arm, oyp], { d: dl, al: 0.55, c1: ci, k: 2 });
    }
  }

  // 4-Lane PCB Bus Routing Traces + Outer Solder Pads
  const laneOffsets = [-0.14, -0.06, 0.06, 0.14];
  const pushPad = (pt: [number, number], nrm: [number, number], d: number) => {
    pushSeg(pt, [pt[0] + nrm[0] * 0.07, pt[1] + nrm[1] * 0.07], { d, al: 0.55, k: 4 });
    const c = [pt[0] + nrm[0] * 0.1, pt[1] + nrm[1] * 0.1];
    const s = 0.016;
    const sq = [
      [c[0] - s, c[1] - s],
      [c[0] + s, c[1] - s],
      [c[0] + s, c[1] + s],
      [c[0] - s, c[1] + s],
    ];
    for (let i = 0; i < 4; i++) pushSeg(sq[i], sq[(i + 1) % 4], { d, al: 0.5, k: 4 });
  };

  const addBusLane = (horiz: boolean, coord: number, sideA: number, sideB: number, laneIdx: number) => {
    const count = horiz ? COLS : ROWS;
    const span = horiz ? roundedHalfSpan(coord, bx, by, RC) : roundedHalfSpan(coord, by, bx, RC);
    const cellStart = (i: number) => (horiz ? -gw / 2 + i * pitch : gh / 2 - i * pitch - CS);
    const cuts = [-span, span];
    for (let i = 0; i < count; i++) cuts.push(cellStart(i), cellStart(i) + CS);
    cuts.sort((a, b) => a - b);

    const dir = laneIdx % 2 ? 1 : -1;
    for (let s = 0; s < cuts.length - 1; s++) {
      const a = cuts[s];
      const b = cuts[s + 1];
      if (b - a < 1e-4) continue;
      const mid = (a + b) * 0.5;
      let c1 = -1;
      let c2 = -1;
      for (let i = 0; i < count; i++) {
        if (mid > cellStart(i) && mid < cellStart(i) + CS) {
          if (sideA >= 0) c1 = horiz ? sideA * COLS + i : i * COLS + sideA;
          if (sideB >= 0) c2 = horiz ? sideB * COLS + i : i * COLS + sideB;
        }
      }
      const segs = Math.max(1, Math.ceil((b - a) / 0.25));
      for (let k = 0; k < segs; k++) {
        const p0 = a + ((b - a) * k) / segs;
        const p1 = a + ((b - a) * (k + 1)) / segs;
        pushSeg(horiz ? [p0, coord] : [coord, p0], horiz ? [p1, coord] : [coord, p1], {
          d: 0.1 + rand() * 0.05,
          al: 0.16,
          c1,
          c2,
          k: 3,
          t0: (p0 + span) / (2 * span),
          t1: (p1 + span) / (2 * span),
          x0: p0 * dir,
          x1: p1 * dir,
        });
      }
    }
    for (const sgn of [-1, 1]) {
      const pt: [number, number] = horiz ? [sgn * span, coord] : [coord, sgn * span];
      pushPad(pt, roundedNormal(pt[0], pt[1], bx, by, RC), 0.35);
    }
  };

  const hChannels = [{ v: gh / 2 + M / 2, a: -1, b: 0 }];
  for (let r = 0; r < ROWS - 1; r++) hChannels.push({ v: gh / 2 - (r + 1) * CS - r * GAP - GAP / 2, a: r, b: r + 1 });
  hChannels.push({ v: -gh / 2 - M / 2, a: ROWS - 1, b: -1 });
  hChannels.forEach((ch) => laneOffsets.forEach((off, idx) => addBusLane(true, ch.v + off, ch.a, ch.b, idx)));

  const vChannels = [{ v: -gw / 2 - M / 2, a: -1, b: 0 }];
  for (let c = 0; c < COLS - 1; c++) vChannels.push({ v: -gw / 2 + (c + 1) * CS + c * GAP + GAP / 2, a: c, b: c + 1 });
  vChannels.push({ v: gw / 2 + M / 2, a: COLS - 1, b: -1 });
  vChannels.forEach((ch) => laneOffsets.forEach((off, idx) => addBusLane(false, ch.v + off, ch.a, ch.b, idx)));

  const symT = (d: number, L: number) => Math.min(d, L - d) / (L / 2);
  for (const [perim, al] of [
    [innerPerim, 0.5],
    [outerPerim, 0.32],
  ] as const) {
    for (let d = 0; d < perim.L; d += 0.04) {
      const d1 = Math.min(perim.L, d + 0.04);
      pushSeg(perim.at(d).p, perim.at(d1).p, { d: 0, al, k: 4, t0: symT(d, perim.L), t1: symT(d1, perim.L) });
    }
  }
  for (let d = 0, idx = 0; d < outerPerim.L; d += 0.1, idx++) {
    const { p, n } = outerPerim.at(d);
    const len = idx % 10 === 0 ? 0.12 : 0.045;
    pushSeg(p, [p[0] + n[0] * len, p[1] + n[1] * len], { d: 0, al: 0.3, k: 4, t0: symT(d, outerPerim.L), t1: symT(d, outerPerim.L) });
  }

  const chipGeo = new THREE.BufferGeometry();
  chipGeo.setAttribute('position', new THREE.Float32BufferAttribute(attrs.pos, 3));
  chipGeo.setAttribute('aT', new THREE.Float32BufferAttribute(attrs.t, 1));
  chipGeo.setAttribute('aD', new THREE.Float32BufferAttribute(attrs.d, 1));
  chipGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(attrs.al, 1));
  chipGeo.setAttribute('aCell', new THREE.Float32BufferAttribute(attrs.c1, 1));
  chipGeo.setAttribute('aCell2', new THREE.Float32BufferAttribute(attrs.c2, 1));
  chipGeo.setAttribute('aKind', new THREE.Float32BufferAttribute(attrs.k, 1));
  chipGeo.setAttribute('aX', new THREE.Float32BufferAttribute(attrs.x, 1));
  chipGeo.setAttribute('aCol', new THREE.Float32BufferAttribute(attrs.col, 3));

  const chipMat = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `
      attribute float aT, aD, aAlpha, aCell, aCell2, aKind, aX;
      attribute vec3 aCol;
      uniform float uReveal, uTime, uOpacity, uWake, uAct[${NCELL}];
      varying float vA, vX, vKind, vAct;
      varying vec3 vC;
      float actOf(float c) { return c < 0.0 ? 0.0 : uAct[int(c + 0.5)]; }
      float wakeOf(float c) {
        if (c < 0.0) return 0.0;
        float f = fract(sin((c * 7.13 + floor(uTime * 12.0)) * 12.9898) * 43758.5453);
        return uWake * (0.65 + 0.35 * step(0.3, f));
      }
      void main() {
        float local = clamp((uReveal * 1.5 - aD * 0.5) / 0.55, 0.0, 1.0);
        float on = 1.0 - smoothstep(local - 0.04, local, aT);
        float act = max(actOf(aCell), actOf(aCell2));
        float k = aKind;
        float boost = k < 0.5 ? 0.6 + 2.35 * act : k < 1.5 ? 0.9 + 1.8 * act : k < 2.5 ? 0.9 + 1.15 * act : k < 3.5 ? 1.0 + 1.25 * act : 1.0;
        float wk = max(wakeOf(aCell), wakeOf(aCell2)) * (1.0 - act * 0.6);
        boost += wk * (k < 0.5 ? 2.0 : k < 1.5 ? 1.6 : k < 2.5 ? 1.5 : k < 3.5 ? 1.0 : 0.0);
        float fl = k < 0.5 ? 0.8 + 0.2 * sin(uTime * (0.7 + aAlpha * 9.0) + aD * 40.0) : 1.0;
        vA = aAlpha * boost * on * fl * uOpacity;
        float electric = k > 1.5 && k < 2.5 ? 0.9 : k > 2.5 && k < 3.5 ? 0.55 : k < 0.5 ? 0.28 : 0.0;
        vC = mix(aCol, vec3(0.36, 0.56, 1.0), act * electric);
        vX = aX; vKind = k; vAct = act;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float vA, vX, vKind, vAct;
      varying vec3 vC;
      uniform float uTime;
      void main() {
        float a = vA;
        if (vKind > 2.5 && vKind < 3.5) {
          float p = fract(vX * 1.6 - uTime * 0.9);
          a *= 1.0 + vAct * smoothstep(0.0, 0.06, p) * (1.0 - smoothstep(0.06, 0.28, p)) * 5.2;
        }
        gl_FragColor = vec4(vC, a);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const chipLines = new THREE.LineSegments(chipGeo, chipMat);
  chipLines.frustumCulled = false;
  chipLines.renderOrder = 1;
  group.add(chipLines);

  // 3. 32 Graphics Core Labels (G00..G31 + active core role badges FLUID/OPTICS/TYPE/SPATIAL/WAVE/MOTION)
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = Math.ceil(2 * bx * 140);
  labelCanvas.height = Math.ceil(2 * by * 140);
  const lCtx = labelCanvas.getContext('2d')!;
  const lx = (x: number) => (x + bx) * 140;
  const ly = (y: number) => (by - y) * 140;
  lCtx.fillStyle = '#fff';
  lCtx.font = '500 11px "SF Mono", Menlo, monospace';
  for (let i = 0; i < NCELL; i++) {
    const [cx, cy] = centre(i);
    lCtx.textAlign = 'left';
    lCtx.textBaseline = 'top';
    lCtx.fillText('G' + String(i).padStart(2, '0'), lx(cx - half + 0.06), ly(cy + half - 0.06));
    const role = activeRoles[i];
    if (role) {
      lCtx.textAlign = 'right';
      lCtx.textBaseline = 'bottom';
      lCtx.fillText(role, lx(cx + half - 0.06), ly(cy - half + 0.06));
    }
  }
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.anisotropy = 4;

  const f4 = (n: number) => n.toFixed(4);
  const labelMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: labelTex } },
    vertexShader: `varying vec2 vUv, vP; void main(){ vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv, vP;
      uniform sampler2D uMap;
      uniform float uOpacity, uReveal, uTime, uWake, uAct[${NCELL}];
      float wakeOf(float c) {
        if (c < 0.0) return 0.0;
        float f = fract(sin((c * 7.13 + floor(uTime * 12.0)) * 12.9898) * 43758.5453);
        return uWake * (0.65 + 0.35 * step(0.3, f));
      }
      void main() {
        vec2 q = vec2(vP.x + ${f4(gw / 2)}, ${f4(gh / 2)} - vP.y) / ${f4(pitch)};
        vec2 ci = floor(q), f = fract(q) * ${f4(pitch)};
        float act = 0.0, cid = -1.0;
        if (ci.x >= 0.0 && ci.y >= 0.0 && ci.x < ${COLS}.0 && ci.y < ${ROWS}.0 && f.x < ${f4(CS)} && f.y < ${f4(CS)}) {
          cid = ci.y * ${COLS}.0 + ci.x;
          act = uAct[int(cid + 0.5)];
        }
        float wk = wakeOf(cid);
        vec2 lc = (f - ${f4(CS / 2)}) / ${f4(CS / 2)};
        float glow = act * (0.045 + 0.11 * (1.0 - smoothstep(0.0, 1.0, length(lc))));
        float wg = wk * (1.0 - act) * (0.025 + 0.06 * (1.0 - smoothstep(0.0, 1.0, length(lc))));
        float t = texture2D(uMap, vUv).a * (0.28 + 0.72 * max(act, wk * 0.55));
        vec3 tc = mix(vec3(0.84, 0.88, 0.95), vec3(0.42, 0.64, 1.0), act);
        float a = t + glow + wg;
        gl_FragColor = vec4((tc * t + vec3(0.42, 0.64, 1.0) * glow + vec3(0.86, 0.9, 0.96) * wg) / max(a, 1e-3), min(a, 1.0) * uOpacity * smoothstep(0.2, 0.7, uReveal));
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const labelPlane = new THREE.Mesh(new THREE.PlaneGeometry(2 * bx, 2 * by), labelMat);
  labelPlane.renderOrder = 2;
  group.add(labelPlane);

  // 4. Perimeter Scrolling Telemetry Data Band
  const bandTex = createTelemetryBandTexture(rand);
  shared.uBand.value = bandTex;
  const bandSegs = Math.ceil(innerPerim.L / 0.03);
  const bPos: number[] = [];
  const bUv: number[] = [];
  const bIdx: number[] = [];
  for (let i = 0; i <= bandSegs; i++) {
    const { p, n } = innerPerim.at((i / bandSegs) * innerPerim.L);
    bPos.push(p[0], p[1], 0, p[0] + n[0] * BW, p[1] + n[1] * BW, 0);
    bUv.push(i / bandSegs, 0, i / bandSegs, 1);
    if (i < bandSegs) {
      const k = i * 2;
      bIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bandGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUv, 2));
  bandGeo.setIndex(bIdx);
  const bandMesh = new THREE.Mesh(
    bandGeo,
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uBand;
        uniform float uRingRot, uOpacity, uReveal, uTime, uFlashU, uFlashAmt, uPerim;
        void main() {
          float u = vUv.x * uPerim / 8.0 + uRingRot;
          vec4 t = texture2D(uBand, vec2(u, 0.06 + vUv.y * 0.88));
          float slot = floor(u * 48.0);
          float fl = 0.72 + 0.28 * step(0.6, fract(sin(slot * 12.9898 + floor(uTime * 2.5)) * 43758.5));
          float flash = uFlashAmt * exp(-pow((vUv.x - uFlashU) * 60.0, 2.0));
          vec3 col = vec3(0.025, 0.032, 0.048) + t.rgb * t.a * (fl * 0.65 + flash * 1.65);
          float du = min(vUv.x, 1.0 - vUv.x) * 2.0;
          float rv = smoothstep(0.0, 0.06, uReveal * 1.3 - du * 1.1);
          gl_FragColor = vec4(col, uOpacity * rv);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    })
  );
  bandMesh.renderOrder = 3;
  group.add(bandMesh);

  // 5. Outer Radiating Electric-Blue & Ice Corona Filaments
  const hPos: number[] = [];
  const hN: number[] = [];
  const hEnd: number[] = [];
  const hBase: number[] = [];
  const hLum: number[] = [];
  const hBucket: number[] = [];
  const hTint: number[] = [];

  for (let s = 0, bkt = 0; s < outerPerim.L; s += 0.015, bkt++) {
    if (rand() < 0.14) continue;
    const rays = 1 + ((rand() * 3) | 0);
    for (let u = 0; u < rays; u++) {
      const { p, n } = outerPerim.at(s + rand() * 0.015);
      const base = rand.range(0.35, 1) * (u ? rand.range(0.4, 0.9) : 1);
      const lum = rand() < 0.1 ? rand.range(0.55, 0.9) : rand.range(0.08, 0.32);
      const tint = rand() < 0.26 ? (rand() < 0.55 ? 1 : 2) : 0;
      for (let end = 0; end < 2; end++) {
        hPos.push(p[0] + n[0] * 0.03, p[1] + n[1] * 0.03, rand.gauss() * 0.03);
        hN.push(n[0], n[1]);
        hEnd.push(end);
        hBase.push(base);
        hLum.push(lum);
        hBucket.push(bkt);
        hTint.push(tint);
      }
    }
  }
  const coronaGeo = new THREE.BufferGeometry();
  coronaGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
  coronaGeo.setAttribute('aN', new THREE.Float32BufferAttribute(hN, 2));
  coronaGeo.setAttribute('aEnd', new THREE.Float32BufferAttribute(hEnd, 1));
  coronaGeo.setAttribute('aBase', new THREE.Float32BufferAttribute(hBase, 1));
  coronaGeo.setAttribute('aLum', new THREE.Float32BufferAttribute(hLum, 1));
  coronaGeo.setAttribute('aBucket', new THREE.Float32BufferAttribute(hBucket, 1));
  coronaGeo.setAttribute('aTint', new THREE.Float32BufferAttribute(hTint, 1));

  const coronaLines = new THREE.LineSegments(
    coronaGeo,
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `
        attribute vec2 aN;
        attribute float aEnd, aBase, aLum, aBucket, aTint;
        uniform float uTime, uLen, uOpacity, uKick, uReveal;
        varying float vA;
        varying vec3 vC;
        float h(float n){ return fract(sin(n) * 43758.5453); }
        float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h(i), h(i+1.0), f); }
        void main() {
          float grp = floor(aBucket / 7.0);
          float n = n1(grp * 0.61 + uTime * 0.32) * 0.65 + n1(aBucket * 0.13 - uTime * 0.21) * 0.35;
          float L = uLen * aBase * (0.1 + 1.05 * pow(n, 1.8)) * (1.0 + uKick * 0.5 * h(grp + floor(uTime * 3.0)));
          L *= smoothstep(0.35, 0.9, uReveal);
          vec3 p = position + vec3(aN * L * aEnd, 0.0);
          vA = aLum * (1.0 - aEnd * 0.92) * uOpacity;
          vC = aTint < 0.5 ? vec3(0.93, 0.95, 1.0) : aTint < 1.5 ? vec3(0.36, 0.56, 1.0) : vec3(0.68, 0.84, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, vA); }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    })
  );
  coronaLines.frustumCulled = false;
  coronaLines.renderOrder = 4;
  group.add(coronaLines);

  // 6. 280 Dynamic Comet Sparks Racing Inside Active Graphics Cores
  const MAX_SEGS = 4800;
  const sparkPos = new Float32Array(MAX_SEGS * 6);
  const sparkCol = new Float32Array(MAX_SEGS * 8);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 4).setUsage(THREE.DynamicDrawUsage));

  const sparkLines = new THREE.LineSegments(
    sparkGeo,
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `attribute vec4 color; varying vec4 vC; uniform float uOpacity;
        void main(){ vC = color; vC.a *= uOpacity; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec4 vC; void main(){ gl_FragColor = vC; }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    })
  );
  sparkLines.frustumCulled = false;
  sparkLines.renderOrder = 5;
  group.add(sparkLines);

  let wakeCache = 0;
  const spawnSpark = (initial: boolean) => {
    const list =
      rand() < 0.75 - 0.5 * wakeCache
        ? cellCurves[active[(rand() * active.length) | 0]]
        : cellCurves[(rand() * NCELL) | 0];
    const cv = list[(rand() * list.length) | 0];
    const r = rand();
    let mode = 0;
    let sp: number;
    if (r < 0.3) sp = rand.range(0.25, 0.45);
    else if (r < 0.65) {
      mode = 1;
      sp = rand.range(0.2, 0.5);
    } else sp = r < 0.85 ? rand.range(0.08, 0.15) : rand.range(0.8, 1.3);
    return {
      cv,
      t: initial ? rand() : 0,
      sp,
      mode,
      len: rand.range(0.12, 0.3),
      bright: rand() < 0.2,
      blue: rand() < 0.45,
    };
  };

  const sparks = Array.from({ length: 280 }, () => spawnSpark(true));
  let kickVal = 0;
  let nextKick = 0.4;
  let ringRot = 0;
  let ringVel = 0.004;
  let ringTarget = 0.004;

  function update(dt: number, elapsed: number, visible: boolean, actArr: number[], wakeAmt: number) {
    shared.uTime.value = elapsed;
    if (!visible) return;
    wakeCache = wakeAmt;
    shared.uWake.value = wakeAmt;
    for (let i = 0; i < NCELL; i++) {
      (shared.uAct.value as number[])[i] = actArr[i] || 0;
    }

    nextKick -= dt;
    if (nextKick <= 0) {
      nextKick = rand.range(0.32, 0.95);
      kickVal = 1;
      shared.uFlashU.value = rand();
      shared.uFlashAmt.value = 1;
      if (rand() < 0.4) {
        ringTarget = rand() < 0.5 ? rand.range(-0.002, 0.002) : rand.range(0.006, 0.02) * (rand() < 0.8 ? 1 : -1);
      }
    }
    kickVal *= Math.exp(-dt * 5);
    shared.uKick.value = kickVal;
    shared.uFlashAmt.value *= Math.exp(-dt * 4);
    ringVel += (ringTarget - ringVel) * clamp(dt * 3);
    ringRot += ringVel * dt;
    shared.uRingRot.value = ringRot;

    let count = 0;
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      sp.t += (sp.mode === 1 ? sp.sp * (0.6 + kickVal * 2.2) : sp.sp) * dt;
      if (sp.t - sp.len > 1) {
        sparks[i] = spawnSpark(false);
        continue;
      }
      const intensity = (sp.bright ? 0.98 : 0.52) * (0.1 + 0.9 * Math.max(actArr[sp.cv.cell] || 0, wakeAmt * 0.75));
      if (intensity < 0.01) continue;
      const rCol = sp.blue ? 0.36 : 0.94;
      const gCol = sp.blue ? 0.62 : 0.96;
      const bCol = 1.0;
      for (let s = 0; s < 8; s++) {
        const t0 = sp.t - sp.len * (s / 8);
        const t1 = sp.t - sp.len * ((s + 1) / 8);
        if (t1 > 1 || t0 < 0 || count >= MAX_SEGS) continue;
        const p0 = evalCurve(sp.cv, clamp(t0));
        const p1 = evalCurve(sp.cv, clamp(t1));
        const o6 = count * 6;
        const o8 = count * 8;
        sparkPos[o6] = p0[0];
        sparkPos[o6 + 1] = p0[1];
        sparkPos[o6 + 2] = 0.005;
        sparkPos[o6 + 3] = p1[0];
        sparkPos[o6 + 4] = p1[1];
        sparkPos[o6 + 5] = 0.005;
        const al = (1 - s / 8) * intensity;
        sparkCol[o8] = rCol;
        sparkCol[o8 + 1] = gCol;
        sparkCol[o8 + 2] = bCol;
        sparkCol[o8 + 3] = al;
        sparkCol[o8 + 4] = rCol;
        sparkCol[o8 + 5] = gCol;
        sparkCol[o8 + 6] = bCol;
        sparkCol[o8 + 7] = al;
        count++;
      }
    }
    sparkGeo.setDrawRange(0, count * 2);
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
  }

  return {
    group,
    shared,
    active,
    NCELL,
    portrait,
    activeCentroid,
    fitDist,
    expertPoint(cellIdx: number, rnd: () => number) {
      const [cx, cy] = centre(cellIdx);
      return new THREE.Vector3(cx + (rnd() - 0.5) * CS * 0.82, cy + (rnd() - 0.5) * CS * 0.82, GZ + (rnd() - 0.5) * 0.08);
    },
    routeOf(tokenIdx: number): [number, number] {
      const n = active.length;
      const a = active[tokenIdx % n];
      let b = active[(tokenIdx * 2 + 3) % n];
      if (b === a) b = active[(tokenIdx + 1) % n];
      return [a, b];
    },
    update,
    dispose: () => {
      labelTex.dispose();
      bandTex.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const m = (obj as THREE.Mesh).material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      });
    },
  };
}
