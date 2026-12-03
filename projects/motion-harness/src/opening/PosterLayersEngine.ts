import * as THREE from 'three';
import { LOGO_CENTER_Y, LOGO_SPAN_W } from './CameraRig';
import { MoEChipField } from './MoEChipField';
import { VecRect } from './IntroTypography';
import {
  createTypeOverlayTexture,
  POSTER_H,
  POSTER_TYPE_BLOCKS,
  POSTER_W,
  SURFACE_ATLAS_METRICS,
  TYPE_LINE_STEP,
} from './ProceduralTextures';
import {
  BOUNCE_TIMING,
  clamp,
  createRand,
  decayFlicker,
  decayHold,
  ease,
  invLerp,
  lerp,
  pulseWindow,
  TIMELINE,
  TWO_PI,
} from './timeline';

export const LAYER_NAMES = [
  'plate.bg',
  'rock.shards',
  'halftone.grid',
  'strips.slant',
  'stroke.a',
  'stroke.b',
  'stroke.c',
  'sun.orange',
  'construct.lines',
  'type.overlay',
] as const;

const SKEW_RAD = (22 * Math.PI) / 180;
const SKEW_TAN = Math.tan(SKEW_RAD);
const SLANT_DIR: [number, number] = [-Math.sin(SKEW_RAD), -Math.cos(SKEW_RAD)];
const PX_SCALE = LOGO_SPAN_W / 1456;
const toWorld = (px: number, py: number): [number, number] => [
  (px - 968) * PX_SCALE,
  -(py - 943) * PX_SCALE + LOGO_CENTER_Y,
];
export const FLOOR_Y = toWorld(968, 1345)[1];

const STROKES = [
  { A: toWorld(585, 659), B: toWorld(363, 1222), r: 118 * PX_SCALE },
  { A: toWorld(869, 733), B: toWorld(695, 1235), r: 110 * PX_SCALE },
  { A: toWorld(1199, 780), B: toWorld(1000, 1221), r: 113 * PX_SCALE },
];
const SUN_LOGO = { c: toWorld(1532, 718), r: 164 * PX_SCALE };
const SUN_POSTER_R = 0.5;
const BALL_START: [number, number] = [-1.85, 2.1];
const BALL_INIT_R = 0.27;

const hexToRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];
const grad3 = (a: string, b: string, c: string): [number, number, number][] => [hexToRgb(a), hexToRgb(b), hexToRgb(c)];

const skewedQuad = (x: number, yTop: number, w: number, yBot: number, skew = SKEW_TAN): [number, number][] => {
  const dx = (yTop - yBot) * skew;
  return [
    [x, yTop],
    [x + w, yTop],
    [x + w - dx, yBot],
    [x - dx, yBot],
  ];
};
const rectQuad = (x0: number, yTop: number, x1: number, yBot: number): [number, number][] => [
  [x0, yTop],
  [x1, yTop],
  [x1, yBot],
  [x0, yBot],
];
const squareQuad = (cx: number, cy: number, s: number): [number, number][] =>
  rectQuad(cx - s / 2, cy + s / 2, cx + s / 2, cy - s / 2);
const alongSlant = (p: [number, number], dist: number): [number, number] => [
  p[0] + SLANT_DIR[0] * dist,
  p[1] + SLANT_DIR[1] * dist,
];

const ORANGE_GRAD = grad3('#ff7a2c', '#ff6a1a', '#e9500c');
const WHITE_GRAD = grad3('#f2f2f0', '#f2f2f0', '#f2f2f0');

interface PosterShapeSpec {
  layer: number;
  type: 'capsule' | 'circle' | 'quad' | 'dots';
  A?: [number, number];
  B?: [number, number];
  c?: [number, number];
  r?: number;
  q?: [number, number][];
  tex?: 'stone' | 'rock' | 'sun';
  texMix?: number;
  texScale?: number;
  texOff?: [number, number];
  col: [number, number, number][];
  logoCol?: [number, number, number][];
  logo?: { A?: [number, number]; B?: [number, number]; c?: [number, number]; r?: number; q?: [number, number][] };
  keepInLogo?: boolean;
  plate?: boolean;
  alpha?: number;
  dot?: number;
  fadeB?: number;
}

const POSTER_SHAPES: PosterShapeSpec[] = [
  // L00: Dark background plate
  {
    layer: 0,
    type: 'quad',
    q: rectQuad(-POSTER_W / 2, 3, POSTER_W / 2, -3),
    tex: 'rock',
    texMix: 0.1,
    texScale: 0.18,
    texOff: [0.37, 0.61],
    col: grad3('#111112', '#0c0c0d', '#09090a'),
    logoCol: grad3('#08090b', '#08090b', '#08090b'),
    keepInLogo: true,
    plate: true,
  },
  // L01: 4 Dramatic craggy monochrome marble rock shards
  { layer: 1, type: 'quad', q: skewedQuad(-1.75, -0.95, 1.1, -2.9), tex: 'rock', texMix: 1, texScale: 0.32, texOff: [0.1, 0.3], col: grad3('#d8d8d8', '#c8c8c8', '#9a9a9a') },
  { layer: 1, type: 'quad', q: skewedQuad(0.55, -1.05, 1.35, -3.05), tex: 'rock', texMix: 1, texScale: 0.28, texOff: [0.5, 0.1], col: grad3('#e0e0e0', '#cfcfcf', '#a5a5a5') },
  { layer: 1, type: 'quad', q: skewedQuad(1.0, 3.05, 1.4, 1.7), tex: 'rock', texMix: 1, texScale: 0.3, texOff: [0.2, 0.7], col: grad3('#b5b5b5', '#a0a0a0', '#7a7a7a') },
  { layer: 1, type: 'quad', q: skewedQuad(-1.15, 3.05, 0.95, 1.95), tex: 'rock', texMix: 1, texScale: 0.3, texOff: [0.8, 0.4], col: grad3('#c0c0c0', '#a8a8a8', '#808080') },
  // L02: 4 Halftone dot blocks
  { layer: 2, type: 'dots', q: rectQuad(-1.95, 1.62, -1.05, 1.25), col: WHITE_GRAD, alpha: 0.55, dot: 0.035 },
  { layer: 2, type: 'dots', q: rectQuad(0.15, -1.15, 1.0, -1.9), col: WHITE_GRAD, alpha: 0.5, dot: 0.04 },
  { layer: 2, type: 'dots', q: rectQuad(0.95, 2.25, 1.98, 1.9), col: WHITE_GRAD, alpha: 0.45, dot: 0.03 },
  { layer: 2, type: 'dots', q: rectQuad(1.76, 0.15, 1.96, -2.4), col: WHITE_GRAD, alpha: 0.4, dot: 0.03 },
  // L03: Metallic stone slant strips (two morph into subtle logo trails!)
  { layer: 3, type: 'quad', q: skewedQuad(1.5, 0.22, 0.4, -2.35), tex: 'stone', texMix: 1, texScale: 0.35, col: grad3('#cfcfcf', '#9b9b9b', '#4a4a4a'), alpha: 0.92 },
  {
    layer: 3,
    type: 'quad',
    q: rectQuad(-0.66, 2.95, -0.4, 1.7),
    tex: 'stone',
    texMix: 1,
    texScale: 0.4,
    col: grad3('#e6e6e6', '#bdbdbd', '#7c7c7c'),
    logo: { q: [toWorld(661, 659), toWorld(702, 659), toWorld(702, 1060), toWorld(661, 1060)] },
    logoCol: grad3('#3c3c3c', '#424242', '#474747'),
  },
  { layer: 3, type: 'quad', q: skewedQuad(-1.35, -1.25, 0.28, -2.75), tex: 'stone', texMix: 1, texScale: 0.4, col: grad3('#d5d5d5', '#9a9a9a', '#3a3a3a'), alpha: 0.9 },
  {
    layer: 3,
    type: 'quad',
    q: rectQuad(0.02, 2.75, 0.28, 1.6),
    tex: 'stone',
    texMix: 1,
    texScale: 0.4,
    col: grad3('#bdbdbd', '#8c8c8c', '#4a4a4a'),
    alpha: 0.85,
    logo: { q: [toWorld(942, 733), toWorld(978, 733), toWorld(978, 1130), toWorld(942, 1130)] },
    logoCol: grad3('#2c2c2c', '#323232', '#373737'),
  },
  // L04–L06: The 3 Slanted Logo Capsule Strokes
  {
    layer: 4,
    type: 'capsule',
    ...STROKES[0],
    tex: 'stone',
    texMix: 1,
    texScale: 0.34,
    texOff: [0.3, 0.2],
    col: grad3('#aaaaa7', '#6e6e6b', '#303030'),
    logo: { ...STROKES[0] },
    logoCol: grad3('#f4f4f2', '#e9e9e6', '#d8d8d4'),
  },
  {
    layer: 5,
    type: 'capsule',
    ...STROKES[1],
    tex: 'stone',
    texMix: 1,
    texScale: 0.34,
    texOff: [0.6, 0.5],
    col: grad3('#d2d0cd', '#8e8e8a', '#3a3c39'),
    logo: { ...STROKES[1] },
    logoCol: grad3('#5c5e5a', '#9a9996', '#d4d2ce'),
  },
  {
    layer: 6,
    type: 'capsule',
    ...STROKES[2],
    tex: 'stone',
    texMix: 1,
    texScale: 0.34,
    texOff: [0.1, 0.8],
    col: grad3('#f4f4f2', '#bdbcb7', '#76766f'),
    logo: { ...STROKES[2] },
    logoCol: grad3('#121212', '#4b4b4e', '#78787c'),
  },
  // L07: Blazing Textured Orange Sun -> Sleek Brand Dot
  {
    layer: 7,
    type: 'circle',
    c: SUN_LOGO.c,
    r: SUN_POSTER_R,
    tex: 'sun',
    texMix: 1,
    col: ORANGE_GRAD,
    logo: { c: SUN_LOGO.c, r: SUN_LOGO.r },
    logoCol: grad3('#ff7524', '#fa6414', '#f04f08'),
  },
  // L08: Brutalist orange & white square dots + vertical orange accent bars
  ...[
    [-1, 1.85, 0.11],
    [2, -1.05, 0.08],
    [-0.55, -2.45, 0.1],
    [0.42, 2.12, 0.07],
    [-1.95, 0.5, 0.07],
  ].map(([x, y, s]) => ({ layer: 8, type: 'quad' as const, q: squareQuad(x, y, s), col: ORANGE_GRAD })),
  ...[
    [-1.965, -0.9, -1.935, -1.8],
    [0.515, -1, 0.555, -1.9],
    [-0.815, -2.2, -0.785, -2.95],
    [1.705, -0.1, 1.725, -1],
  ].map(([x0, y0, x1, y1]) => ({ layer: 8, type: 'quad' as const, q: rectQuad(x0, y0, x1, y1), col: ORANGE_GRAD })),
  ...[
    [-1.25, -1.65, 0.09],
    [1.35, -0.45, 0.12],
    [0.05, -2.72, 0.07],
  ].map(([x, y, s]) => ({ layer: 8, type: 'quad' as const, q: squareQuad(x, y, s), col: WHITE_GRAD, alpha: 0.9 })),
];

interface ConstructLine {
  pts: [number, number][];
  al: number;
  col: [number, number, number];
}

const CONSTRUCT_LINES: ConstructLine[] = (() => {
  const out: ConstructLine[] = [];
  const W: [number, number, number] = [0.92, 0.93, 0.95];
  const O: [number, number, number] = [1.0, 0.42, 0.1];
  const seg = (a: [number, number], b: [number, number], al = 0.18, col = W) => out.push({ pts: [a, b], al, col });
  seg([-POSTER_W / 2, FLOOR_Y], [POSTER_W / 2, FLOOR_Y], 0.34);
  seg([-1.55, 3], [-1.55, -3], 0.14);
  seg([0.62, 3], [0.62, 1.15], 0.12);
  seg([1.98, 3], [1.98, -3], 0.12);
  seg([-0.9, 3], [-0.9, 1.45], 0.14);
  seg([-POSTER_W / 2, -1], [POSTER_W / 2, -1], 0.14);
  seg([-POSTER_W / 2, -1.95], [0.8, -1.95], 0.12);
  seg([0.5, 2.55], [POSTER_W / 2, 2.55], 0.16);
  seg([1.9, 2.95], alongSlant([1.9, 2.95], 3.4), 0.14);
  seg([-0.2, 3], alongSlant([-0.2, 3], 1.6), 0.1);
  seg([2.1, -1.2], alongSlant([2.1, -1.2], 1.9), 0.12);

  const arc = (cx: number, cy: number, r: number, a0Deg: number, a1Deg: number, al: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const a = ((a0Deg + ((a1Deg - a0Deg) * i) / 40) * Math.PI) / 180;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    out.push({ pts, al, col: W });
  };
  arc(0.6, -0.4, 2.1, 100, 215, 0.18);
  arc(SUN_LOGO.c[0], SUN_LOGO.c[1], 0.75, 195, 345, 0.22);
  arc(-0.4, 0.9, 1.5, 10, 70, 0.14);
  for (const [x, y] of [
    [1.55, 2.68],
    [-1.85, -1.85],
    [1.9, 0.95],
    [-0.25, -0.35],
    [-1.9, 2.95],
  ]) {
    seg([x - 0.09, y], [x + 0.09, y], 0.7);
    seg([x, y - 0.09], [x, y + 0.09], 0.7);
  }
  seg([-0.95, -1.95], [-0.95, -2.98], 0.9, O);
  seg([0.98, -2.1], [0.98, -2.9], 0.8, O);
  return out;
})();

function morphShape(spec: PosterShapeSpec, t: number) {
  const mix2 = (a: [number, number], b: [number, number]): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  if (!spec.logo) return spec;
  if (spec.type === 'capsule' && spec.A && spec.B && spec.logo.A && spec.logo.B) {
    return { A: mix2(spec.A, spec.logo.A), B: mix2(spec.B, spec.logo.B), r: lerp(spec.r!, spec.logo.r!, t) };
  }
  if (spec.type === 'circle' && spec.c && spec.logo.c) {
    return { c: mix2(spec.c, spec.logo.c), r: lerp(spec.r!, spec.logo.r!, t) };
  }
  if (spec.q && spec.logo.q) {
    return { q: spec.q.map((pt, i) => mix2(pt, spec.logo!.q![i])) };
  }
  return spec;
}

/* =========================== 1. DISSOLVE PARTICLES (9,600) =========================== */

export interface DissolveParticles {
  object: THREE.Points;
  uniforms: Record<string, THREE.IUniform>;
  build: (
    rects: VecRect[],
    unproject: (sx: number, sy: number) => THREE.Vector3,
    routeTarget: (rand: () => number, rect: VecRect) => { p: THREE.Vector3; e: number }
  ) => Record<number, number>;
  dispose: () => void;
}

export function createDissolveParticles(limit = 9600): DissolveParticles {
  const TRAIL_SEGS = 4;
  const geo = new THREE.BufferGeometry();
  const aStart = new Float32Array(limit * 3);
  const aEnd = new Float32Array(limit * 3);
  const aMeta = new Float32Array(limit * 4);
  const aCol = new Float32Array(limit * 3);

  geo.setAttribute('position', new THREE.BufferAttribute(aStart, 3));
  geo.setAttribute('aStart', new THREE.BufferAttribute(aStart, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(aEnd, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(aMeta, 4));
  geo.setAttribute('aCol', new THREE.BufferAttribute(aCol, 3));
  geo.setDrawRange(0, 0);

  const uniforms: Record<string, THREE.IUniform> = {
    uT: { value: 0 },
    uTime: { value: 0 },
    uPx: { value: 1 },
    uOpacity: { value: 1 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 aStart, aEnd, aCol;
      attribute vec4 aMeta; // t0, dur, size, seed
      uniform float uT, uTime, uPx, uOpacity;
      varying vec3 vC;
      varying float vA;
      float eio(float x){ return x < 0.5 ? 4.0*x*x*x : 1.0 - pow(-2.0*x + 2.0, 3.0) / 2.0; }
      void main() {
        float lp = clamp((uT - aMeta.x) / aMeta.y, 0.0, 1.0);
        float e = eio(lp);
        vec3 mid = mix(aStart, aEnd, 0.45) + vec3(sin(aMeta.w * 40.0) * 0.7, 0.35 + aMeta.w * 0.5, 0.6 + aMeta.w * 0.9);
        vec3 a = mix(aStart, mid, e);
        vec3 b = mix(mid, aEnd, e);
        vec3 p = mix(a, b, e);
        p.xy += vec2(sin(uTime * 3.0 + aMeta.w * 80.0), cos(uTime * 2.6 + aMeta.w * 50.0)) * 0.004 * (1.0 - e);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float born = step(aMeta.x, uT);
        vA = born * (1.0 - smoothstep(0.82, 1.0, lp)) * uOpacity;
        vC = aCol;
        gl_PointSize = aMeta.z * uPx * (1.0 + sin(3.14159 * e) * 1.2) * (8.0 / -mv.z);
      }`,
    fragmentShader: `
      varying vec3 vC;
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float a = smoothstep(0.5, 0.0, d);
        if (a * vA < 0.003) discard;
        gl_FragColor = vec4(vC, a * a * vA);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 800;

  function build(
    rects: VecRect[],
    unproject: (sx: number, sy: number) => THREE.Vector3,
    routeTarget: (rand: () => number, rect: VecRect) => { p: THREE.Vector3; e: number }
  ): Record<number, number> {
    const rand = createRand(5);
    const totalArea = rects.reduce((acc, r) => acc + r.w * r.h, 0) || 1;
    const earliestArrival: Record<number, number> = {};
    let idx = 0;

    for (const rect of rects) {
      const count = Math.round(((rect.w * rect.h) / totalArea) * (limit / TRAIL_SEGS) * 0.96);
      for (let i = 0; i < count && idx + TRAIL_SEGS <= limit; i++) {
        const sx = rect.x + rand() * rect.w;
        const sy = rect.y + rand() * rect.h;
        const { p: dst, e: cell } = routeTarget(rand, rect);
        const t0 = rect.t0 + rand() * 1.1;
        const dur = 3.0 + rand() * 2.4;
        const src = unproject(sx, sy);
        const size = 1.2 + rand() ** 3 * 3.2;
        const seed = rand();
        earliestArrival[cell] = Math.min(earliestArrival[cell] ?? 1e9, t0 + dur * 0.8);
        const col: [number, number, number] = rect.hot
          ? [1, 0.5 + rand() * 0.15, 0.2]
          : rect.lit
          ? [1, 1, 1]
          : [0.82 + rand() * 0.15, 0.85 + rand() * 0.12, 0.92];

        for (let seg = 0; seg < TRAIL_SEGS; seg++, idx++) {
          aStart.set([src.x, src.y, src.z], idx * 3);
          aEnd.set([dst.x, dst.y, dst.z], idx * 3);
          aMeta.set([t0 + seg * 0.09, dur, size * (1 - seg * 0.18), seed], idx * 4);
          const dim = seg ? 0.55 / seg : 1;
          aCol.set([col[0] * dim, col[1] * dim, col[2] * dim], idx * 3);
        }
      }
    }

    geo.setDrawRange(0, idx);
    for (const k of ['aStart', 'aEnd', 'aMeta', 'aCol']) {
      geo.attributes[k].needsUpdate = true;
    }
    return earliestArrival;
  }

  return {
    object: points,
    uniforms,
    build,
    dispose: () => {
      points.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

/* =========================== 2. 10-LAYER SDF POSTER ENGINE =========================== */

const LAYER_SDF_VERT = `
varying vec2 vP;
varying float vDepth;
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const LAYER_SDF_FRAG = `
precision highp float;
varying vec2 vP;
varying float vDepth;
uniform float uType;
uniform vec2 uA, uB;
uniform float uR;
uniform vec2 uQ[4];
uniform vec3 uCol0, uCol1, uCol2;
uniform sampler2D uTex;
uniform sampler2D uSurface;
uniform vec4 uSurfaceGrid;
uniform float uTexMix, uTexScale, uTexKind;
uniform vec2 uTexOff;
uniform float uGrungeAmt;
uniform float uOpacity, uReveal, uOutline, uFadeB, uClip, uDot, uLogo, uTime;
uniform vec2 uHatch;
uniform float uFill, uHead, uHeadSoft, uOMask, uRevDir;
uniform vec3 uLineCol;
uniform vec2 uBounds;

float scanFill(float s, float front, float width) {
  return 1.0 - smoothstep(front - width, front, s);
}
float scanHatch(float q) {
  return 1.0 - smoothstep(0.0, max(1e-4, fwidth(q) * 1.2), abs(fract(q + 0.5) - 0.5));
}
float scanEdge(float s, float front, float sharpness) {
  float x = (s - front) * sharpness;
  return exp(-x * x);
}
float surfaceSample(float tile, vec2 c, bool mirrored) {
  vec2 m = mirrored ? 1.0 - abs(mod(c, 2.0) - 1.0) : fract(c);
  float tex = uSurfaceGrid.x, gutter = uSurfaceGrid.y;
  vec2 size = uSurfaceGrid.zw;
  vec2 uv = (vec2(tile * (tex + 2.0 * gutter), 0.0) + gutter + m * tex) / size;
  vec2 k = tex / size;
  return textureGrad(uSurface, uv, dFdx(c) * k, dFdy(c) * k).r;
}
float surfaceTone(float kind, vec2 c) {
  float t = surfaceSample(kind < 1.5 ? 0.0 : 1.0, c, true);
  return kind < 1.5 ? 0.3 + t * 0.78 : pow(t, 1.15) * 1.15;
}
float halftone(vec2 grid, float feather) {
  float d = length(fract(grid) - 0.5);
  float aa = max(1e-5, fwidth(d) * feather);
  return 1.0 - smoothstep(0.22 - aa, 0.22 + aa, d);
}
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdQuad(vec2 p) {
  float d = dot(p - uQ[0], p - uQ[0]);
  float s = 1.0;
  for (int i = 0, j = 3; i < 4; j = i, i++) {
    vec2 e = uQ[j] - uQ[i], w = p - uQ[i];
    vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= uQ[i].y, p.y < uQ[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s *= -1.0;
  }
  return s * sqrt(d);
}
vec3 grad3Col(float g) {
  return g < 0.5 ? mix(uCol0, uCol1, g * 2.0) : mix(uCol1, uCol2, (g - 0.5) * 2.0);
}

void main() {
  vec2 p = vP;
  float d, g;
  if (uType < 0.5) {
    d = sdSegment(p, uA, uB) - uR;
    vec2 ax = normalize(uB - uA);
    g = (dot(p - uA, ax) + uR) / (length(uB - uA) + 2.0 * uR);
  } else if (uType < 1.5) {
    d = length(p - uA) - uR;
    g = dot(p - uA, normalize(vec2(1.0, -1.0))) / (2.0 * uR) + 0.5;
  } else {
    d = sdQuad(p);
    float yt = max(max(uQ[0].y, uQ[1].y), max(uQ[2].y, uQ[3].y));
    float yb = min(min(uQ[0].y, uQ[1].y), min(uQ[2].y, uQ[3].y));
    g = (yt - p.y) / max(yt - yb, 1e-4);
  }
  g = clamp(g, 0.0, 1.0);
  float aa = max(fwidth(d), 1e-4);
  float inside = 1.0 - smoothstep(-aa, aa, d);

  vec3 col = grad3Col(g);
  if (uTexKind > 0.5 && uTexKind < 2.5) {
    col *= mix(1.0, surfaceTone(uTexKind, p * uTexScale + uTexOff), uTexMix);
  } else if (uTexKind > 2.5) {
    vec2 uv = (p - uA) / (uR * 2.16) + 0.5;
    vec3 t = texture2D(uTex, uv).rgb;
    col = mix(col, t * 1.08, uTexMix);
  }
  float gr = surfaceSample(2.0, p * 0.21 + uTexOff * 0.3 + 0.27, false);
  col += gr * uGrungeAmt * 0.35;

  float a = inside;
  if (uType > 2.5) {
    a *= halftone(p / uDot, 1.0);
  }
  a *= 1.0 - uFadeB * smoothstep(0.62, 0.98, g);

  float s = mix(g, 1.0 - g, uRevDir);
  float front = uFill;
  float live = step(0.001, uReveal);
  float filled = scanFill(s, front, 0.06);
  float zone = (1.0 - filled) * (1.0 - smoothstep(uHead - uHeadSoft, uHead, s)) * live;
  float q = dot(p, uHatch) * 46.0;
  float hatch = scanHatch(q);
  float outline = (1.0 - smoothstep(0.0, aa * 1.6, abs(d))) * mix(1.0, 1.0 - smoothstep(uHead - 0.01, uHead, s), uOMask);
  float edge = scanEdge(s, front, 28.0) * inside * live * (1.0 - step(0.999, uReveal));
  float la = clamp(inside * hatch * zone * 0.55 + outline * uOutline * 0.75 + edge * 0.9, 0.0, 1.0);
  a *= filled;
  vec3 c = mix(col, uLineCol, la * (1.0 - a * 0.6));
  a = max(a, la);

  vec2 ap = abs(p) - uBounds;
  float clip = 1.0 - smoothstep(0.0, aa, max(ap.x, ap.y));
  a *= mix(1.0, clip, uClip);
  a *= smoothstep(0.25, 1.4, vDepth);
  a *= uOpacity;
  if (a < 0.002) discard;
  gl_FragColor = vec4(c, a);
}`;

function buildFrameOutline(w: number, h: number, corner: number): THREE.BufferGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const pts = [-hw, hh, 0, hw, hh, 0, hw, hh, 0, hw, -hh, 0, hw, -hh, 0, -hw, -hh, 0, -hw, -hh, 0, -hw, hh, 0];
  for (const [sx, sy] of [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    pts.push(sx * hw, sy * hh, 0, sx * (hw - corner), sy * hh, 0, sx * hw, sy * (hh - corner), 0, sx * hw, sy * hh, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

export interface PosterState {
  decay: number;
  z: number[];
  reveal: number[];
  outline: number[];
  fill: number[];
  head: number[];
  soft: number[];
  omask: number[];
  opacity: number;
  logo: number;
  frame: number;
  plate: number;
  grunge: number;
  still: number;
}

export interface PosterLayers {
  root: THREE.Group;
  zUniform: { value: number[] };
  logoMeshes: THREE.Mesh[];
  update: (state: PosterState) => void;
  dispose: () => void;
}

export function createPosterLayers(textures: { surfaces: THREE.Texture; sun: THREE.Texture }): PosterLayers {
  const root = new THREE.Group();
  const groups = LAYER_NAMES.map(() => {
    const g = new THREE.Group();
    root.add(g);
    return g;
  });

  const layerZ = LAYER_NAMES.map((_, i) => i - (LAYER_NAMES.length - 1) / 2);
  const zUniform = { value: layerZ.slice() };
  const boundsUniform = { value: new THREE.Vector2(POSTER_W / 2, POSTER_H / 2) };
  const surfGrid = new THREE.Vector4(
    SURFACE_ATLAS_METRICS.TILE,
    SURFACE_ATLAS_METRICS.GUTTER,
    SURFACE_ATLAS_METRICS.WIDTH,
    SURFACE_ATLAS_METRICS.HEIGHT
  );
  const defaultHatch = new THREE.Vector2(Math.cos(SKEW_RAD), -Math.sin(SKEW_RAD));
  const TYPE_ID = { capsule: 0, circle: 1, quad: 2, dots: 3 };

  const elements = POSTER_SHAPES.map((spec, idx) => {
    const pts: [number, number][] = [];
    const collect = (s: { A?: [number, number]; B?: [number, number]; c?: [number, number]; r?: number; q?: [number, number][] }) => {
      if (s.A && s.B && s.r !== undefined) {
        for (const p of [s.A, s.B]) {
          pts.push([p[0] - s.r, p[1] - s.r], [p[0] + s.r, p[1] + s.r]);
        }
      } else if (s.c && s.r !== undefined) {
        pts.push([s.c[0] - s.r, s.c[1] - s.r], [s.c[0] + s.r, s.c[1] + s.r]);
      } else if (s.q) {
        s.q.forEach((p) => pts.push(p));
      }
    };
    collect(spec);
    if (spec.logo) collect(spec.logo);

    const pad = 0.04;
    let x0 = Math.max(Math.min(...pts.map((p) => p[0])) - pad, -POSTER_W / 2 - pad);
    let x1 = Math.min(Math.max(...pts.map((p) => p[0])) + pad, POSTER_W / 2 + pad);
    let y0 = Math.max(Math.min(...pts.map((p) => p[1])) - pad, -POSTER_H / 2 - pad);
    let y1 = Math.min(Math.max(...pts.map((p) => p[1])) + pad, POSTER_H / 2 + pad);
    if (spec.plate) {
      x0 = -POSTER_W * 3;
      x1 = POSTER_W * 3;
      y0 = -POSTER_H * 2;
      y1 = POSTER_H * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);

    const texKind = spec.tex === 'stone' ? 1 : spec.tex === 'rock' ? 2 : spec.tex === 'sun' ? 3 : 0;
    const isOrange = spec.tex === 'sun' || (spec.col[0][0] > 0.9 && spec.col[0][2] < 0.3);
    const uniforms: Record<string, THREE.IUniform> = {
      uType: { value: TYPE_ID[spec.type] },
      uA: { value: new THREE.Vector2() },
      uB: { value: new THREE.Vector2() },
      uR: { value: 0 },
      uQ: { value: [0, 1, 2, 3].map(() => new THREE.Vector2()) },
      uCol0: { value: new THREE.Color() },
      uCol1: { value: new THREE.Color() },
      uCol2: { value: new THREE.Color() },
      uTex: { value: textures.sun },
      uSurface: { value: textures.surfaces },
      uSurfaceGrid: { value: surfGrid },
      uTexKind: { value: texKind },
      uTexMix: { value: spec.texMix ?? 0 },
      uTexScale: { value: spec.texScale ?? 0.3 },
      uTexOff: { value: new THREE.Vector2(...(spec.texOff || [idx * 0.137, idx * 0.291])) },
      uGrungeAmt: { value: spec.type === 'dots' ? 0 : 1 },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
      uOutline: { value: 0 },
      uFadeB: { value: spec.fadeB || 0 },
      uClip: { value: spec.plate ? 0 : 1 },
      uDot: { value: spec.dot || 0.04 },
      uLogo: { value: 0 },
      uTime: { value: 0 },
      uBounds: boundsUniform,
      uHatch: {
        value:
          spec.type === 'capsule' && spec.A && spec.B
            ? new THREE.Vector2(spec.A[1] - spec.B[1], spec.B[0] - spec.A[0]).normalize()
            : defaultHatch,
      },
      uFill: { value: -1 },
      uHead: { value: -1 },
      uHeadSoft: { value: 0.45 },
      uOMask: { value: 0 },
      uRevDir: { value: spec.type === 'capsule' ? 1 : 0 },
      uLineCol: { value: new THREE.Color(isOrange ? '#ff8a4a' : '#e8eaee') },
    };

    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: LAYER_SDF_VERT,
        fragmentShader: LAYER_SDF_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      })
    );
    mesh.renderOrder = 10 + spec.layer * 20 + (idx % 20);
    mesh.frustumCulled = false;
    groups[spec.layer].add(mesh);

    const area = spec.q
      ? (Math.max(...spec.q.map((p) => p[0])) - Math.min(...spec.q.map((p) => p[0]))) *
        (Math.max(...spec.q.map((p) => p[1])) - Math.min(...spec.q.map((p) => p[1])))
      : spec.c
      ? Math.PI * spec.r! * spec.r!
      : Math.hypot(spec.A![0] - spec.B![0], spec.A![1] - spec.B![1]) * 2 * spec.r! + Math.PI * spec.r! * spec.r!;

    return {
      spec,
      mesh,
      u: uniforms,
      alpha: spec.alpha ?? 1,
      seed: ((idx * 0.618034 + 0.13) % 1) * 0.92,
      area,
      big: false,
    };
  });

  const sortedAreas = elements.map((e) => e.area).sort((a, b) => a - b);
  const bigThreshold = sortedAreas[Math.floor(sortedAreas.length * 0.4)];
  elements.forEach((el) => {
    el.big = el.spec.type === 'capsule' || (el.spec.type !== 'dots' && el.area >= bigThreshold);
  });

  // L09: Swiss Mono Poster Typography Plane
  const typeTex = createTypeOverlayTexture();
  const typeUniforms = { uMap: { value: typeTex }, uOpacity: { value: 0 }, uReveal: { value: 0 } };
  const typeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(POSTER_W, POSTER_H),
    new THREE.ShaderMaterial({
      uniforms: typeUniforms,
      vertexShader: `varying vec2 vUv; varying float vDepth;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vUv; varying float vDepth; uniform sampler2D uMap; uniform float uOpacity, uReveal;
        void main(){
          vec4 t = texture2D(uMap, vUv);
          float s = 1.0 - vUv.y;
          float front = uReveal * 1.2 - 0.1;
          float on = 1.0 - smoothstep(front - 0.04, front, s);
          float a = t.a * on * uOpacity * smoothstep(0.25, 1.4, vDepth);
          if (a < 0.003) discard;
          gl_FragColor = vec4(t.rgb, a);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    })
  );
  typeMesh.renderOrder = 209;
  typeMesh.frustumCulled = false;
  groups[9].add(typeMesh);

  // Subtle corner-bracketed 3D frames on each of the 10 Z-layers
  const frameMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: `varying float vDepth; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vDepth; uniform float uOpacity; void main(){ gl_FragColor = vec4(0.9,0.92,0.96, uOpacity * smoothstep(0.25,1.4,vDepth)); }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const frameGeo = buildFrameOutline(POSTER_W, POSTER_H, 0.18);
  groups.forEach((g) => {
    const f = new THREE.LineSegments(frameGeo, frameMat);
    f.renderOrder = 5;
    f.frustumCulled = false;
    g.add(f);
  });

  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();

  function update(st: PosterState) {
    for (let i = 0; i < groups.length; i++) groups[i].position.z = st.z[i];
    zUniform.value = st.z;

    for (const el of elements) {
      const { spec, u } = el;
      const geo = morphShape(spec, st.logo);
      const decayVal = el.big ? decayHold(st.decay, el.seed, st.still) : decayFlicker(st.decay, el.seed);

      if (spec.type === 'capsule' && geo.A && geo.B) {
        (u.uA.value as THREE.Vector2).set(geo.A[0], geo.A[1]);
        (u.uB.value as THREE.Vector2).set(geo.B[0], geo.B[1]);
        u.uR.value = geo.r;
      } else if (spec.type === 'circle' && geo.c) {
        (u.uA.value as THREE.Vector2).set(geo.c[0], geo.c[1]);
        u.uR.value = geo.r;
      } else if (geo.q) {
        const qArr = u.uQ.value as THREE.Vector2[];
        geo.q.forEach((pt, i) => qArr[i].set(pt[0], pt[1]));
      }

      const targetCols = spec.logoCol || spec.col;
      (['uCol0', 'uCol1', 'uCol2'] as const).forEach((k, ci) => {
        tmpA.setRGB(...spec.col[ci]);
        tmpB.setRGB(...targetCols[ci]);
        const mixT = spec.plate ? st.decay : spec.type === 'capsule' ? 1 - decayVal : spec.logoCol ? st.logo : 0;
        (u[k].value as THREE.Color).copy(tmpA).lerp(tmpB, mixT);
      });

      const keep = Boolean(spec.logo || spec.keepInLogo);
      const matFade = spec.plate ? 1 - st.decay : decayVal;
      const vis = spec.plate ? 1 - st.decay : keep ? 1 : matFade;
      const texFade = keep ? matFade : 1;

      u.uTexMix.value = (spec.texMix ?? 0) * texFade;
      u.uGrungeAmt.value = (spec.type === 'dots' ? 0 : 1) * texFade * st.grunge;
      u.uFadeB.value = (spec.fadeB || 0) * (1 - st.logo);
      u.uClip.value = spec.plate ? 0 : 1 - (spec.logo ? st.logo : 0);
      u.uReveal.value = st.reveal[spec.layer];
      u.uFill.value = st.fill[spec.layer];
      u.uHead.value = st.head[spec.layer];
      u.uHeadSoft.value = st.soft[spec.layer];
      u.uOMask.value = st.omask[spec.layer];
      u.uOutline.value = st.outline[spec.layer];
      u.uOpacity.value = el.alpha * vis * st.opacity * (spec.plate ? st.plate : 1);
    }

    typeUniforms.uReveal.value = st.reveal[9];
    typeUniforms.uOpacity.value = st.opacity * decayHold(st.decay, 0.42, st.still);
    frameMat.uniforms.uOpacity.value = st.frame;
  }

  return {
    root,
    zUniform,
    logoMeshes: elements.filter((e) => e.spec.logo && !e.spec.keepInLogo).map((e) => e.mesh),
    update,
    dispose: () => {
      typeTex.dispose();
      frameGeo.dispose();
      frameMat.dispose();
      root.traverse((o) => {
        if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
        const m = (o as THREE.Mesh).material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      });
    },
  };
}

/* =========================== 3. COMET-HEAD STROKE WEAVER (Stage 06) =========================== */

const WEAVE_TIMING: Record<number, [number, number]> = {
  0: [38.6, 0],
  1: [39.0, 0.45],
  2: [40.3, 0.4],
  3: [41.2, 0.45],
  10: [44.2, 0.3], // Ball wireframe sphere
  8: [55.2, 0.9],
  9: [58.2, 0.9],
};

function clipLineToQuad(pt: [number, number], dir: [number, number], quad: [number, number][]): [number, number] | null {
  let lo = -1e9;
  let hi = 1e9;
  const n = quad.length;
  let cx = 0;
  let cy = 0;
  quad.forEach((p) => {
    cx += p[0] / n;
    cy += p[1] / n;
  });
  for (let i = 0; i < n; i++) {
    const a = quad[i];
    const b = quad[(i + 1) % n];
    let nx = -(b[1] - a[1]);
    let ny = b[0] - a[0];
    if (nx * (cx - a[0]) + ny * (cy - a[1]) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const p = nx * (pt[0] - a[0]) + ny * (pt[1] - a[1]);
    const d = nx * dir[0] + ny * dir[1];
    if (Math.abs(d) < 1e-9) {
      if (p < 0) return null;
      continue;
    }
    const t = -p / d;
    if (d > 0) lo = Math.max(lo, t);
    else hi = Math.min(hi, t);
  }
  return hi > lo ? [lo, hi] : null;
}

function buildWeavePaths() {
  const out: { layer: number; col: [number, number, number]; paths: [number, number][][]; keep: number[] | null; cols?: [number, number, number][] }[] = [];
  const C_W: [number, number, number] = [0.86, 0.88, 0.92];
  const C_ROCK: [number, number, number] = [0.7, 0.73, 0.8];
  const C_O: [number, number, number] = [1, 0.48, 0.16];
  const close = (q: [number, number][]) => [...q, q[0]];
  const centerOf = (pts: [number, number][]) =>
    pts.reduce<[number, number]>((acc, p) => [acc[0] + p[0] / pts.length, acc[1] + p[1] / pts.length], [0, 0]);
  const shrink = (q: [number, number][], k: number): [number, number][] => {
    const [cx, cy] = centerOf(q);
    return q.map((p) => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
  };
  const clampQ = (q: [number, number][]): [number, number][] =>
    q.map(([x, y]) => [clamp(x, -POSTER_W / 2, POSTER_W / 2), clamp(y, -3, 3)]);

  const l8Extras: ConstructLine[] = [];

  for (const s of POSTER_SHAPES) {
    if (s.type === 'capsule' || s.type === 'circle' || !s.q) continue;
    const q = s.plate ? s.q : clampQ(s.q);
    if (s.layer === 8) {
      l8Extras.push({ pts: close(q), al: 0.22, col: s.col === ORANGE_GRAD ? C_O : C_W });
      continue;
    }
    const paths: [number, number][][] = [close(q)];
    if (s.plate) {
      paths.push(close(rectQuad(-1.9815, 2.86, POSTER_W / 2 - 0.14, -2.86)));
      for (const [sx, sy] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const px = (sx * POSTER_W) / 2;
        const py = sy * 3;
        paths.push([
          [px - sx * 0.3, py],
          [px, py],
          [px, py - sy * 0.3],
        ]);
      }
    } else if (s.type === 'dots') {
      paths.push(close(shrink(q, 0.86)));
      const [x0, y0] = q[0];
      const [x1, y1] = q[2];
      for (let i = 1; i < 5; i++) {
        const y = lerp(y0, y1, i / 5);
        paths.push(i % 2 ? [[x0, y], [x1, y]] : [[x1, y], [x0, y]]);
      }
      for (let i = 1; i < 6; i++) {
        const x = lerp(x0, x1, i / 6);
        paths.push(i % 2 ? [[x, y0], [x, y1]] : [[x, y1], [x, y0]]);
      }
    } else {
      paths.push(close(shrink(q, 0.86)));
      const dir: [number, number] = Math.abs(q[0][0] - q[3][0]) < 1e-4 ? [0, -1] : SLANT_DIR;
      const perp: [number, number] = [-dir[1], dir[0]];
      const [cx, cy] = centerOf(q);
      let flip = false;
      for (let off = -2; off <= 2; off += 0.08) {
        const hit = clipLineToQuad([cx + perp[0] * off, cy + perp[1] * off], dir, q);
        if (!hit) continue;
        const p0: [number, number] = [cx + perp[0] * off + dir[0] * hit[0], cy + perp[1] * off + dir[1] * hit[0]];
        const p1: [number, number] = [cx + perp[0] * off + dir[0] * hit[1], cy + perp[1] * off + dir[1] * hit[1]];
        paths.push(flip ? [p1, p0] : [p0, p1]);
        flip = !flip;
      }
    }
    out.push({ layer: s.layer, col: s.tex === 'rock' ? C_ROCK : C_W, paths, keep: null });
  }

  // Layer 8 construct lines split across 3 weaving comet streams
  const allL8 = [...CONSTRUCT_LINES, ...l8Extras].map((l) => ({ ...l, c: centerOf(l.pts) }));
  allL8.sort((a, b) => a.c[0] - b.c[0]);
  const chunk = Math.ceil(allL8.length / 3);
  for (let b = 0; b < 3; b++) {
    const slice = allL8.slice(b * chunk, (b + 1) * chunk).sort((a, c) => c.c[1] - a.c[1]);
    out.push({
      layer: 8,
      col: [0.92, 0.93, 0.95],
      paths: slice.map((x) => x.pts),
      keep: slice.map((x) => x.al),
      cols: slice.map((x) => x.col),
    });
  }

  // Layer 9 typography wireframe boxes
  for (const side of [-1, 1]) {
    const paths: [number, number][][] = [];
    for (const blk of POSTER_TYPE_BLOCKS.filter((b) => Math.sign(b.x) === side).sort((a, b) => b.y - a.y)) {
      const h = blk.lines.length * TYPE_LINE_STEP;
      const w = 0.62;
      paths.push(
        close([
          [blk.x - 0.03, blk.y + 0.04],
          [blk.x + w, blk.y + 0.04],
          [blk.x + w, blk.y - h],
          [blk.x - 0.03, blk.y - h],
        ])
      );
      for (let i = 0; i < blk.lines.length; i++) {
        const y = blk.y - (i + 0.6) * TYPE_LINE_STEP;
        paths.push([
          [blk.x, y],
          [blk.x + Math.min(w, blk.lines[i].length * 0.055), y],
        ]);
      }
      paths.push([
        [blk.x, blk.y - h - 0.06],
        [blk.x + 0.16, blk.y - h - 0.06],
      ]);
    }
    out.push({ layer: 9, col: [0.95, 0.95, 0.97], paths, keep: null });
  }

  return out;
}

function buildBallWireRings(): number[][][][] {
  const sample = (fn: (a: number) => [number, number, number]) =>
    Array.from({ length: 41 }, (_, i) => fn((i / 40) * TWO_PI));
  const lats = [-60, -30, 0, 30, 60].map((deg) => {
    const rad = (deg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return sample((a) => [Math.cos(a) * c, s, Math.sin(a) * c]);
  });
  return Array.from({ length: 6 }, (_, i) => {
    const rad = (i * Math.PI) / 6;
    const lon = sample((a) => [Math.cos(a) * Math.cos(rad), Math.sin(a), Math.cos(a) * Math.sin(rad)]);
    return i < lats.length ? [lon, lats[i]] : [lon];
  });
}

function chainPaths(paths: number[][][], keep: number[] | null) {
  const pts: [number, number, number][] = [];
  const kinds: number[] = [];
  const rest: number[] = [];
  const owner: number[] = [];
  let curOwner = 0;
  const push = (p: number[], k: number, r: number) => {
    pts.push([p[0], p[1], p[2] || 0]);
    kinds.push(k);
    rest.push(r);
    owner.push(curOwner);
  };
  paths.forEach((path, pIdx) => {
    curOwner = pIdx;
    const r = keep ? keep[pIdx] : -1;
    if (pIdx === 0) {
      push(path[0], 1, r);
    } else {
      const prev = pts[pts.length - 1];
      const next = [path[0][0], path[0][1], path[0][2] || 0];
      const d = Math.hypot(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);
      const segs = Math.max(2, Math.ceil(d / 0.06));
      const hop = Math.min(0.5, 0.08 + d * 0.3);
      for (let i = 1; i <= segs; i++) {
        const u = i / segs;
        push([lerp(prev[0], next[0], u), lerp(prev[1], next[1], u), lerp(prev[2], next[2], u) + Math.sin(Math.PI * u) * hop], 0, -1);
      }
    }
    for (let i = 1; i < path.length; i++) push(path[i], 1, r);
  });

  const s = [0];
  for (let i = 1; i < pts.length; i++) {
    s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  }
  return { pts, kinds, rest, owner, s, len: s[s.length - 1] || 1 };
}

export interface CometWeaver {
  object: THREE.LineSegments;
  uniforms: Record<string, THREE.IUniform>;
  layerDone: Record<number, number>;
  layerFirst: Record<number, number>;
  dispose: () => void;
}

export function createCometWeaver(zUniform: { value: number[] }, chip: MoEChipField): CometWeaver {
  const rand = createRand(1234);
  interface ThreadItem {
    layer: number;
    col: [number, number, number];
    cols?: [number, number, number][];
    ch: ReturnType<typeof chainPaths>;
    st: number;
    cd: number;
    dd: number;
  }
  const threads: ThreadItem[] = [];
  const layerCounts: Record<number, number> = {};

  const addThread = (
    layer: number,
    col: [number, number, number],
    paths: number[][][],
    keep: number[] | null,
    idxInLayer: number,
    cols?: [number, number, number][]
  ) => {
    const ch = chainPaths(paths, keep);
    const [baseT, gap] = WEAVE_TIMING[layer] ?? [40, 0.4];
    const cd = layer === 10 ? 2.2 : layer >= 8 ? 2.4 : 2.0;
    const dd = layer === 10 ? 1.3 : Math.min(4, Math.max(1.6, ch.len * 0.05));
    threads.push({ layer, col, cols, ch, st: baseT + idxInLayer * gap, cd, dd });
  };

  for (const item of buildWeavePaths()) {
    layerCounts[item.layer] = (layerCounts[item.layer] || 0) + 1;
    addThread(item.layer, item.col, item.paths, item.keep, layerCounts[item.layer] - 1, item.cols);
  }
  buildBallWireRings().forEach((rings, idx) => addThread(10, [1, 1, 1], rings, null, idx));

  let totalVerts = 0;
  for (const th of threads) totalVerts += (28 + th.ch.pts.length - 1) * 2;

  const aP = new Float32Array(totalVerts * 3);
  const aS = new Float32Array(totalVerts);
  const aK = new Float32Array(totalVerts);
  const aLi = new Float32Array(totalVerts);
  const aTm = new Float32Array(totalVerts * 4);
  const aO = new Float32Array(totalVerts * 3);
  const aF = new Float32Array(totalVerts * 3);
  const aC = new Float32Array(totalVerts * 3);
  const aR = new Float32Array(totalVerts);
  const aSeed = new Float32Array(totalVerts);

  const layerDone: Record<number, number> = {};
  const layerFirst: Record<number, number> = {};
  let cursor = 0;

  threads.forEach((th, tIdx) => {
    const origin = chip.expertPoint(chip.active[tIdx % chip.active.length], rand);
    const seed = rand();
    const tm = [th.st, th.cd, th.dd, th.ch.len];
    const firstPt = th.ch.pts[0];
    layerDone[th.layer] = Math.max(layerDone[th.layer] ?? 0, th.st + th.cd + th.dd);
    layerFirst[th.layer] = Math.min(layerFirst[th.layer] ?? 1e9, th.st + th.cd);

    const pushV = (p: number[], s: number, k: number, r: number, col = th.col) => {
      aP.set(p, cursor * 3);
      aS[cursor] = s;
      aK[cursor] = k;
      aLi[cursor] = th.layer;
      aTm.set(tm, cursor * 4);
      aO.set([origin.x, origin.y, origin.z], cursor * 3);
      aF.set(firstPt, cursor * 3);
      aC.set(col, cursor * 3);
      aR[cursor] = r;
      aSeed[cursor] = seed;
      cursor++;
    };

    // 28-segment curved Bezier connector from active MoE cell -> poster layer
    for (let i = 0; i < 28; i++) {
      pushV([i / 28, 0, 0], i / 28 - 1, 2, -1);
      pushV([(i + 1) / 28, 0, 0], (i + 1) / 28 - 1, 2, -1);
    }

    const { pts, kinds, rest, owner, s, len } = th.ch;
    for (let i = 1; i < pts.length; i++) {
      const col = th.cols ? th.cols[owner[i]] : th.col;
      pushV(pts[i - 1], s[i - 1] / len, kinds[i], rest[i], col);
      pushV(pts[i], s[i] / len, kinds[i], rest[i], col);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(aP, 3));
  geo.setAttribute('aP', new THREE.BufferAttribute(aP, 3));
  geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  geo.setAttribute('aK', new THREE.BufferAttribute(aK, 1));
  geo.setAttribute('aLi', new THREE.BufferAttribute(aLi, 1));
  geo.setAttribute('aTm', new THREE.BufferAttribute(aTm, 4));
  geo.setAttribute('aO', new THREE.BufferAttribute(aO, 3));
  geo.setAttribute('aF', new THREE.BufferAttribute(aF, 3));
  geo.setAttribute('aC', new THREE.BufferAttribute(aC, 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(aR, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));

  const uniforms: Record<string, THREE.IUniform> = {
    uT: { value: 0 },
    uTime: { value: 0 },
    uLayerZ: zUniform,
    uLayerFade: { value: Array(10).fill(1) },
    uConnectorBend: { value: 1 },
    uKeep: { value: 1 },
    uAll: { value: 1 },
    uBall: { value: new THREE.Vector3() },
    uBallR: { value: BALL_INIT_R },
    uBallRot: { value: 0 },
    uBallWire: { value: 0.5 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 aP, aO, aF, aC;
      attribute vec4 aTm;
      attribute float aS, aK, aLi, aR, aSeed;
      uniform float uT, uTime, uLayerZ[10], uLayerFade[10], uKeep, uBallR, uBallRot, uBallWire, uConnectorBend;
      uniform vec3 uBall;
      varying float vS, vH, vK, vLen, vRest, vConn;
      varying vec3 vC;
      float eio(float x){ return x < 0.5 ? 4.0*x*x*x : 1.0 - pow(-2.0*x + 2.0, 3.0) / 2.0; }
      vec3 toW(vec3 p, int li) {
        if (li >= 10) {
          float c = cos(uBallRot), s = sin(uBallRot);
          return uBall + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) * uBallR;
        }
        return vec3(p.xy, p.z + uLayerZ[li]);
      }
      void main() {
        int li = int(aLi + 0.5);
        float st = aTm.x, cd = aTm.y, dd = aTm.z;
        float tc = clamp((uT - st) / cd, 0.0, 1.0);
        float td = clamp((uT - st - cd) / dd, 0.0, 1.0);
        float h = uT < st ? -2.0 : uT < st + cd ? eio(tc) - 1.0 : mix(td, td * td * (3.0 - 2.0 * td), 0.6);
        vec3 p;
        if (aK > 1.5) {
          vec3 tgt = toW(aF, li);
          vec3 mid = mix(aO, tgt, 0.5) + uConnectorBend * vec3(sin(aSeed * 31.0) * 1.6, 1.0 + aSeed * 1.8, cos(aSeed * 17.0) * 0.8);
          float u = aP.x;
          p = mix(mix(aO, mid, u), mix(mid, tgt, u), u);
          p.y += sin(u * 9.0 + uTime * 2.0 + aSeed * 20.0) * 0.04 * sin(3.14159 * u);
        } else {
          p = toW(aP, li);
        }
        vS = aS; vH = h; vK = aK; vLen = aTm.w; vC = aC;
        vRest = aR >= 0.0 ? aR * uKeep : li >= 10 ? uBallWire : 0.32 * uLayerFade[li < 10 ? li : 0];
        vConn = 1.0 - td;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying float vS, vH, vK, vLen, vRest, vConn;
      varying vec3 vC;
      uniform float uAll;
      void main() {
        if (vS > vH) discard;
        float d = vH - vS;
        float a;
        float head = 0.0;
        if (vK > 1.5) a = smoothstep(0.3, 0.0, d) * 0.95 + 0.28 * vConn;
        else if (vK < 0.5) a = smoothstep(0.5, 0.0, d * vLen) * 0.5;
        else {
          float dw = d * vLen;
          head = exp(-dw * dw / 0.006);
          a = vRest + head * 0.9 + smoothstep(1.4, 0.0, dw) * 0.35;
        }
        a *= uAll;
        if (a < 0.003) discard;
        gl_FragColor = vec4(mix(vC, vec3(1.0), clamp(head + (vK > 1.5 ? 0.5 : 0.0), 0.0, 1.0)), min(a, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const obj = new THREE.LineSegments(geo, mat);
  obj.frustumCulled = false;
  obj.renderOrder = 700;

  return {
    object: obj,
    uniforms,
    layerDone,
    layerFirst,
    dispose: () => {
      obj.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

/* =========================== 4. BOUNCING BALL + FLOOR GRID + RINGS =========================== */

const REBOUND_KEYS = ['r1', 'r2', 'r3'] as const;
const FALL_KEYS = ['drop', 'f1', 'f2'] as const;
const riseEase = (x: number) => lerp(x, ease.out2(x), 0.6);
const fallEase = (x: number) => lerp(x, ease.in2(x), 0.6);
const quadBez = (a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] => [
  (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
  (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
];

export function evalBallKinematics(t: number) {
  if (t < BOUNCE_TIMING.drop[0]) return { x: BALL_START[0], y: BALL_START[1], f: 3.5, r: BALL_INIT_R };
  if (t < BOUNCE_TIMING.drop[1]) {
    const u = ease.in2(invLerp(t, BOUNCE_TIMING.drop[0], BOUNCE_TIMING.drop[1]));
    const p = quadBez(BALL_START, [lerp(BALL_START[0], STROKES[0].B[0], 0.5), BALL_START[1]], STROKES[0].B, u);
    return { x: p[0], y: p[1], f: lerp(3.5, 4, u), r: lerp(BALL_INIT_R, STROKES[0].r, u) };
  }
  for (let i = 0; i < 3; i++) {
    const rk = BOUNCE_TIMING[REBOUND_KEYS[i]];
    if (t < rk[1]) {
      const u = riseEase(invLerp(t, rk[0], rk[1]));
      return {
        x: lerp(STROKES[i].B[0], STROKES[i].A[0], u),
        y: lerp(STROKES[i].B[1], STROKES[i].A[1], u),
        f: 4 + i,
        r: STROKES[i].r,
      };
    }
    if (i < 2) {
      const fk = BOUNCE_TIMING[FALL_KEYS[i + 1]];
      if (t < fk[1]) {
        const u = fallEase(invLerp(t, fk[0], fk[1]));
        const p = quadBez(
          STROKES[i].A,
          [lerp(STROKES[i].A[0], STROKES[i + 1].B[0], 0.5), STROKES[i].A[1] + 0.2],
          STROKES[i + 1].B,
          u
        );
        return { x: p[0], y: p[1], f: lerp(4 + i, 5 + i, u), r: lerp(STROKES[i].r, STROKES[i + 1].r, u) };
      }
    }
  }
  if (t < BOUNCE_TIMING.arc[1]) {
    const u = invLerp(t, BOUNCE_TIMING.arc[0], BOUNCE_TIMING.arc[1]);
    const e = lerp(u, ease.inOut2(u), 0.6);
    const p = quadBez(
      STROKES[2].A,
      [lerp(STROKES[2].A[0], SUN_LOGO.c[0], 0.4), Math.max(STROKES[2].A[1], SUN_LOGO.c[1]) + 0.7],
      SUN_LOGO.c,
      e
    );
    return { x: p[0], y: p[1], f: lerp(6, 7, e), r: lerp(STROKES[2].r, BALL_INIT_R * 1.1, e) };
  }
  return {
    x: SUN_LOGO.c[0],
    y: SUN_LOGO.c[1],
    f: 7,
    r: lerp(BALL_INIT_R * 1.1, SUN_POSTER_R, ease.out3(invLerp(t, BOUNCE_TIMING.grow[0], BOUNCE_TIMING.grow[1]))),
  };
}

export function evalStrokeScan(idx: number, t: number) {
  const [r0, r1] = BOUNCE_TIMING[REBOUND_KEYS[idx]];
  const { A, B, r } = STROKES[idx];
  const len = Math.hypot(A[0] - B[0], A[1] - B[1]);
  const toFrac = (u: number) => (u * len + r) / (len + 2 * r);
  const posAt = (sec: number) =>
    sec < r0 ? -0.05 : sec < r1 ? toFrac(riseEase(invLerp(sec, r0, r1))) : Math.min(1.2, toFrac(1) + (sec - r1) * 0.6);
  const head = posAt(t);
  const fill = posAt(t - 0.8);
  return {
    head,
    fill,
    reveal: t >= r0 ? Math.max(0.002, clamp((fill + 0.15) / 1.3)) : 0,
    outline: invLerp(t, r0 - 0.05, r0 + 0.3) * (1 - invLerp(t, r1 + 1.5, r1 + 3.5)),
  };
}

export interface BouncingBallRig {
  group: THREE.Group;
  bindWeave: (u: Record<string, THREE.IUniform>) => void;
  update: (t: number, zArr: number[], cam: THREE.Camera, keepFade: number) => void;
  dispose: () => void;
}

export function createBouncingBallRig(): BouncingBallRig {
  const group = new THREE.Group();
  const ballU = { uOpacity: { value: 0 }, uOrange: { value: 0 } };
  const ballMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: ballU,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uOpacity, uOrange;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p);
          float a = 1.0 - smoothstep(1.0 - fwidth(d) * 1.5, 1.0, d);
          if (a <= 0.0) discard;
          vec3 n = vec3(p, sqrt(max(0.0, 1.0 - d * d)));
          float l = clamp(dot(n, normalize(vec3(-0.5, 0.6, 0.8))), 0.0, 1.0);
          vec3 base = mix(vec3(0.93, 0.93, 0.91), vec3(1.0, 0.42, 0.1), uOrange);
          gl_FragColor = vec4(base * (0.32 + 0.78 * l) + pow(l, 18.0) * 0.35, a * uOpacity);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    })
  );
  ballMesh.renderOrder = 850;
  ballMesh.frustumCulled = false;
  group.add(ballMesh);

  const makeFloorMat = (rgb: [number, number, number]) =>
    new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0 }, uCol: { value: new THREE.Color(...rgb) } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vW; uniform float uOpacity; uniform vec3 uCol;
        void main(){ float f = 1.0 - smoothstep(1.8, 5.5, length(vec2(vW.x * 1.3, vW.z))); gl_FragColor = vec4(uCol, uOpacity * f); }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

  // 3D perspective bounce floor grid
  const gPts: number[] = [];
  for (let x = -2.1; x <= 2.11; x += 0.3) gPts.push(x, 0, -5.5, x, 0, 5.5);
  for (let z = -5; z <= 5.01; z += 0.5) gPts.push(-2.12, 0, z, 2.12, 0, z);
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPts, 3));
  const floorGrid = new THREE.LineSegments(gGeo, makeFloorMat([0.92, 0.93, 0.96]));
  floorGrid.position.y = FLOOR_Y;
  floorGrid.renderOrder = 6;
  floorGrid.frustumCulled = false;
  group.add(floorGrid);

  // 3 Impact shockwave rings
  const ringPts: number[] = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * TWO_PI;
    ringPts.push(Math.cos(a), 0, Math.sin(a));
  }
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
  const impactRings = [0, 1, 2].map(() => {
    const ln = new THREE.Line(ringGeo, makeFloorMat([1, 0.95, 0.9]));
    ln.renderOrder = 7;
    ln.frustumCulled = false;
    group.add(ln);
    return ln;
  });
  const impactTimes = [BOUNCE_TIMING.drop[1], BOUNCE_TIMING.f1[1], BOUNCE_TIMING.f2[1]];

  // Dashed parabolic air-arc trajectory
  const arcBuf = new Float32Array(4200);
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', new THREE.BufferAttribute(arcBuf, 3).setUsage(THREE.DynamicDrawUsage));
  const arcMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uOpacity; void main(){ gl_FragColor = vec4(0.95, 0.95, 0.97, uOpacity); }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const arcLines = new THREE.LineSegments(arcGeo, arcMat);
  arcLines.renderOrder = 705;
  arcLines.frustumCulled = false;
  group.add(arcLines);

  const isAirborne = (sec: number) =>
    FALL_KEYS.some((k) => sec >= BOUNCE_TIMING[k][0] && sec < BOUNCE_TIMING[k][1]) ||
    (sec >= BOUNCE_TIMING.arc[0] && sec < BOUNCE_TIMING.arc[1]);

  let weaveUniforms: Record<string, THREE.IUniform> | null = null;
  const sampleZ = (f: number, zArr: number[]) => {
    const idx = Math.min(8, Math.floor(f));
    return lerp(zArr[idx], zArr[idx + 1], f - idx);
  };

  function update(t: number, zArr: number[], cam: THREE.Camera, keepFade: number) {
    const k = evalBallKinematics(t);
    const bz = sampleZ(k.f, zArr);
    if (weaveUniforms) {
      (weaveUniforms.uBall.value as THREE.Vector3).set(k.x, k.y, bz);
      weaveUniforms.uBallR.value = k.r;
      weaveUniforms.uBallRot.value = t * 1.7;
      weaveUniforms.uBallWire.value = 0.5 * (1 - invLerp(t, BOUNCE_TIMING.grow[0] + 0.3, BOUNCE_TIMING.grow[1] + 0.8));
    }

    const solidVis =
      invLerp(t, BOUNCE_TIMING.form[1] - 1, BOUNCE_TIMING.form[1]) *
      (1 - invLerp(t, BOUNCE_TIMING.grow[0] + 0.5, BOUNCE_TIMING.grow[1] + 0.6));
    ballMesh.visible = solidVis > 0.001;
    ballU.uOpacity.value = solidVis * 0.92;
    ballU.uOrange.value = invLerp(t, BOUNCE_TIMING.arc[0], BOUNCE_TIMING.grow[0]);
    ballMesh.position.set(k.x, k.y, bz);
    ballMesh.quaternion.copy(cam.quaternion);
    ballMesh.scale.setScalar(k.r * 2 * 0.9);

    const floorVis = 0.45 * Math.min(invLerp(t, 48.8, 50.4), 1 - invLerp(t, 61.5, 66));
    floorGrid.visible = floorVis > 0.001;
    (floorGrid.material as THREE.ShaderMaterial).uniforms.uOpacity.value = floorVis;

    impactRings.forEach((ring, idx) => {
      const age = (t - impactTimes[idx]) / 1.4;
      ring.visible = age > 0 && age < 1;
      if (!ring.visible) return;
      ring.position.set(STROKES[idx].B[0], FLOOR_Y + 0.002, zArr[4 + idx]);
      ring.scale.setScalar(STROKES[idx].r + age * 0.9);
      (ring.material as THREE.ShaderMaterial).uniforms.uOpacity.value = Math.pow(1 - age, 1.5) * 0.8;
    });

    const arcAlpha = 0.32 * invLerp(t, BOUNCE_TIMING.drop[0], BOUNCE_TIMING.drop[0] + 0.3) * keepFade;
    arcLines.visible = arcAlpha > 0.001 && t > BOUNCE_TIMING.drop[0];
    if (arcLines.visible) {
      let count = 0;
      let stepIdx = 0;
      let prev: [number, number, number] | null = null;
      const limit = Math.min(t, BOUNCE_TIMING.arc[1]);
      for (let s = BOUNCE_TIMING.drop[0]; s <= limit && count < 1398; s += 0.02, stepIdx++) {
        const bk = evalBallKinematics(s);
        const pt: [number, number, number] = [bk.x, bk.y, sampleZ(bk.f, zArr)];
        if (prev && isAirborne(s) && stepIdx % 2 === 0) {
          arcBuf.set(prev, count * 3);
          arcBuf.set(pt, count * 3 + 3);
          count += 2;
        }
        prev = pt;
      }
      arcGeo.setDrawRange(0, count);
      arcGeo.attributes.position.needsUpdate = true;
      arcMat.uniforms.uOpacity.value = arcAlpha;
    }
  }

  return {
    group,
    bindWeave: (u) => {
      weaveUniforms = u;
    },
    update,
    dispose: () => {
      group.traverse((o) => {
        if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
        const m = (o as THREE.Mesh).material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      });
    },
  };
}

/* =========================== 5. LAYER TIMELINE ORCHESTRATOR =========================== */

const STANDARD_LAYERS = [0, 1, 2, 3, 8, 9];
const SCAN_LEAD = 1.2;
const SCAN_DUR = 3.6;

export function createPosterOrchestrator() {
  const count = LAYER_NAMES.length;
  const zeros = () => Array<number>(count).fill(0);
  const state: PosterState = {
    decay: 0,
    z: zeros(),
    reveal: zeros(),
    outline: zeros(),
    fill: zeros(),
    head: zeros(),
    soft: zeros(),
    omask: zeros(),
    opacity: 0,
    logo: 0,
    frame: 0,
    plate: 1,
    grunge: 1,
    still: 0,
  };
  const revStart = zeros();

  function update(
    pageT: number,
    elapsed: number,
    cam: THREE.Camera,
    poster: PosterLayers,
    weaver: CometWeaver,
    ball: BouncingBallRig
  ) {
    const collapse = ease.inOut3(invLerp(pageT, TIMELINE.collapse[0], TIMELINE.collapse[1]));
    const depthBreath = 1 + 0.1 * pulseWindow(pageT, 46, 50, 58, 62);
    for (let i = 0; i < count; i++) {
      state.z[i] = (i - (count - 1) / 2) * depthBreath * (1 - collapse) + i * 0.002;
    }

    const fadeArr = weaver.uniforms.uLayerFade.value as number[];
    const revealStd = (li: number, startSec: number) => {
      revStart[li] = startSec;
      const r = ease.inOut2(invLerp(pageT, startSec, startSec + SCAN_DUR));
      state.reveal[li] = r;
      state.fill[li] = r * 1.3 - 0.15;
      state.head[li] = state.fill[li] + 0.45;
      state.soft[li] = 0.45;
      state.omask[li] = 0;
      state.outline[li] = invLerp(pageT, startSec - 3, startSec - 0.8) * (1 - invLerp(pageT, startSec + 3, startSec + 5.5));
      fadeArr[li] = (1 - 0.75 * invLerp(pageT, startSec + 2.5, startSec + 5.5)) * (1 - invLerp(pageT, 66, 71));
    };

    for (const li of STANDARD_LAYERS) revealStd(li, (weaver.layerDone[li] ?? 42) - SCAN_LEAD);
    revealStd(7, BOUNCE_TIMING.grow[0] - 0.2);

    for (let s = 0; s < 3; s++) {
      const scan = evalStrokeScan(s, pageT);
      const li = 4 + s;
      revStart[li] = BOUNCE_TIMING[REBOUND_KEYS[s]][0];
      state.reveal[li] = scan.reveal;
      state.fill[li] = scan.fill;
      state.head[li] = scan.head;
      state.soft[li] = 0.015;
      state.omask[li] = 1;
      state.outline[li] = scan.outline;
    }

    state.opacity = invLerp(pageT, 41.5, 43.5);
    state.decay = invLerp(pageT, TIMELINE.decay[0], TIMELINE.decay[1]);
    state.logo = ease.inOut3(invLerp(pageT, TIMELINE.logo[0], TIMELINE.logo[1]));
    state.frame = 0.16 * pulseWindow(pageT, 42, 45, 63, 67);

    poster.root.visible = state.opacity > 0.001;
    poster.update(state);

    const keepFade = decayHold(state.decay, 0.3, state.still);
    weaver.object.visible = pageT > 38.3 && pageT < 80.5;
    weaver.uniforms.uT.value = pageT;
    weaver.uniforms.uTime.value = elapsed;
    weaver.uniforms.uKeep.value = keepFade;
    weaver.uniforms.uAll.value = keepFade;
    ball.update(pageT, state.z, cam, keepFade);
  }

  return { state, revStart, update };
}

/* =========================== 6. INTERACTIVE POINTER SPARKS =========================== */

export function createPointerSparks() {
  const MAX_PTS = 480;
  const MAX_LINES = 96;
  const group = new THREE.Group();

  const pPos = new THREE.BufferAttribute(new Float32Array(MAX_PTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const pCol = new THREE.BufferAttribute(new Float32Array(MAX_PTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const pSize = new THREE.BufferAttribute(new Float32Array(MAX_PTS), 1).setUsage(THREE.DynamicDrawUsage);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', pPos);
  pGeo.setAttribute('color', pCol);
  pGeo.setAttribute('size', pSize);
  pGeo.setDrawRange(0, 0);

  const pMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 } },
    vertexShader: `
      attribute float size; attribute vec3 color; varying vec3 vC; uniform float uPx;
      void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.0, size * uPx / -mv.z); }`,
    fragmentShader: `
      varying vec3 vC;
      void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; float a = exp(-d * d * 5.0) * (1.0 - smoothstep(0.85, 1.0, d)); gl_FragColor = vec4(vC * a, a); }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const lPos = new THREE.BufferAttribute(new Float32Array(MAX_LINES * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const lCol = new THREE.BufferAttribute(new Float32Array(MAX_LINES * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', lPos);
  lGeo.setAttribute('color', lCol);
  lGeo.setDrawRange(0, 0);
  const lMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });

  const ptsMesh = new THREE.Points(pGeo, pMat);
  const lnMesh = new THREE.LineSegments(lGeo, lMat);
  ptsMesh.frustumCulled = lnMesh.frustumCulled = false;
  ptsMesh.renderOrder = lnMesh.renderOrder = 1000;
  group.add(ptsMesh, lnMesh);

  interface Mote {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    max: number;
    size: number;
    a: number;
    warm: boolean;
  }

  const motes: Mote[] = [];
  const WARM: [number, number, number] = [1, 0.56, 0.28];
  const COOL: [number, number, number] = [0.82, 0.88, 1];
  let W = 1;
  let H = 1;
  let aspect = 1.6;
  let tanHalf = 0.315;
  let prevX = -1;
  let prevY = -1;
  let distAcc = 0;

  const toCam = (sx: number, sy: number, depth = 5): [number, number, number] => {
    const r = depth * tanHalf;
    return [((sx / W) * 2 - 1) * r * aspect, (1 - (sy / H) * 2) * r, -depth];
  };

  const spawn = (pos: [number, number, number], vel: [number, number, number], life: number, size: number, a: number, warm: boolean) => {
    if (motes.length < 280) motes.push({ x: pos[0], y: pos[1], z: pos[2], vx: vel[0], vy: vel[1], vz: vel[2], life, max: life, size, a, warm });
  };

  const input = {
    move(sx: number, sy: number) {
      if (prevX >= 0) {
        distAcc += Math.hypot(sx - prevX, sy - prevY);
        const unit = (10 * tanHalf) / Math.max(1, H);
        while (distAcc > 30) {
          distAcc -= 30;
          const ang = Math.random() * TWO_PI;
          const p = toCam(sx + Math.cos(ang) * 6, sy + Math.sin(ang) * 6, 5);
          spawn(p, [(Math.cos(ang) * 6 + (Math.random() - 0.5) * 6) * unit, (Math.random() + 0.2) * 6 * unit, 0], 0.55 + Math.random() * 0.35, 1.3, 0.34, Math.random() < 0.45);
        }
      }
      prevX = sx;
      prevY = sy;
    },
    down(sx: number, sy: number) {
      const unit = (10 * tanHalf) / Math.max(1, H);
      const origin = toCam(sx, sy, 5);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TWO_PI;
        const spd = (70 + Math.random() * 60) * unit;
        spawn(origin, [Math.cos(a) * spd, Math.sin(a) * spd, (Math.random() - 0.5) * 40 * unit], 0.48, 1.5, 0.85, i % 2 === 0);
      }
    },
    leave() {
      prevX = prevY = -1;
    },
  };

  function update(dt: number, cam: THREE.PerspectiveCamera, vw: number, vh: number, dpr: number) {
    W = vw;
    H = vh;
    aspect = cam.aspect;
    tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    pMat.uniforms.uPx.value = (vh * dpr) / (2 * tanHalf);
    const unit = (10 * tanHalf) / Math.max(1, vh);
    let pCount = 0;

    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.life -= dt;
      if (m.life <= 0) {
        motes.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-dt * 3.2);
      m.vx *= damp;
      m.vy *= damp;
      m.vz *= damp;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      if (pCount < MAX_PTS) {
        const c = m.warm ? WARM : COOL;
        const al = m.a * (m.life / m.max);
        pPos.setXYZ(pCount, m.x, m.y, m.z);
        pCol.setXYZ(pCount, c[0] * al, c[1] * al, c[2] * al);
        pSize.setX(pCount, m.size * unit * 18);
        pCount++;
      }
    }
    pGeo.setDrawRange(0, pCount);
    pPos.needsUpdate = pCol.needsUpdate = pSize.needsUpdate = true;
    lGeo.setDrawRange(0, 0);
  }

  return {
    group,
    input,
    update,
    dispose: () => {
      pGeo.dispose();
      lGeo.dispose();
      pMat.dispose();
      lMat.dispose();
    },
  };
}

/* =========================== 7. FILM GRAIN + CA + VIGNETTE POST PASS =========================== */

export const FILM_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uGrain: { value: 0.055 },
    uVig: { value: 0.42 },
    uCA: { value: 0.0007 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uTime, uGrain, uVig, uCA;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 frag = vUv * uRes;
      vec2 dir = vUv - 0.5;
      vec3 col;
      col.r = texture2D(tDiffuse, clamp(vUv + dir * uCA, 0.0, 1.0)).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, clamp(vUv - dir * uCA, 0.0, 1.0)).b;
      col += (hash(frag + fract(uTime) * 91.7) - 0.5) * uGrain;
      float v = smoothstep(1.45, 0.25, length(vUv * 2.0 - 1.0));
      col *= mix(1.0, v, uVig);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export const COMPOSE_CODE_LINES = [
  'mh.layer("plate.bg").fill("#0c0c0d").grain(.12)',
  'mh.layer("rock.shards").tex("rock_dark").skew(22)',
  'mh.layer("halftone").dots({ size: 9, alpha: .5 })',
  'mh.layer("strips").tex("stone").skew(22)',
  'const ball = mh.ball(.27).drop().bounce(3)',
  'mh.layer("stroke.a").trail(ball, 1)',
  'mh.layer("stroke.b").trail(ball, 2)',
  'mh.layer("stroke.c").trail(ball, 3)',
  'mh.layer("sun").from(ball).fill("#FF6A1A")',
  'mh.layer("lines").stroke(1).accents("#FF6A1A")',
  'mh.layer("type").text(BLOCKS).track(.42)',
  'mh.compose(layers).render()',
] as const;
