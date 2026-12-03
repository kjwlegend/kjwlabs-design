import * as THREE from 'three';
import { CHIP_CONSTS, getChipLayout } from './MoEChipField';
import { POSTER_W } from './ProceduralTextures';
import { clamp, ease, invLerp, lerp, pulseWindow } from './timeline';

const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(17.5));
const CHIP_Z = CHIP_CONSTS.GZ;
export const LOGO_CENTER_Y = 0.32;
export const LOGO_SPAN_W = 3.6;
const LOGO_SPAN_H = 1.9;

interface CamKey {
  t: number;
  p: [number, number, number];
  l: [number, number, number];
  fov: number;
  roll: number;
  c2?: boolean;
}

function buildCubicSpline(xs: number[], ys: number[]) {
  const n = xs.length - 1;
  const h: number[] = [];
  for (let i = 0; i < n; i++) h.push(xs[i + 1] - xs[i]);
  const slope = (i: number) => (ys[i + 1] - ys[i]) / h[i];

  const a: number[] = [];
  const b: number[] = [];
  const c: number[] = [];
  const rhs: number[] = [];
  for (let i = 0; i <= n; i++) {
    a.push(i ? h[i - 1] : 0);
    c.push(i < n ? h[i] : 0);
    b.push(i === 0 ? 2 * h[0] : i === n ? 2 * h[n - 1] : 2 * (h[i - 1] + h[i]));
    rhs.push(i === 0 ? 6 * slope(0) : i === n ? -6 * slope(n - 1) : 6 * (slope(i) - slope(i - 1)));
  }
  for (let i = 1; i <= n; i++) {
    const f = a[i] / b[i - 1];
    b[i] -= f * c[i - 1];
    rhs[i] -= f * rhs[i - 1];
  }
  const m = Array<number>(n + 1).fill(0);
  m[n] = rhs[n] / b[n];
  for (let i = n - 1; i >= 0; i--) m[i] = (rhs[i] - c[i] * m[i + 1]) / b[i];

  return (x: number) => {
    let i = 0;
    while (i < n - 1 && x > xs[i + 1]) i++;
    const hi = h[i];
    const dx1 = xs[i + 1] - x;
    const dx0 = x - xs[i];
    return (
      (m[i] * dx1 ** 3 + m[i + 1] * dx0 ** 3) / (6 * hi) +
      (ys[i] / hi - (m[i] * hi) / 6) * dx1 +
      (ys[i + 1] / hi - (m[i + 1] * hi) / 6) * dx0
    );
  };
}

function evalHermite(xs: number[], ys: number[], x: number): number {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (x > xs[i + 1]) i++;
  const d = (k: number) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  const tang = (k: number) => {
    if (k === 0 || k === n - 1) return 0;
    const d0 = d(k - 1);
    const d1 = d(k);
    if (d0 * d1 <= 0) return 0;
    const avg = (d0 + d1) * 0.5;
    return Math.sign(avg) * Math.min(Math.abs(avg), 3 * Math.abs(d0), 3 * Math.abs(d1));
  };
  const hi = xs[i + 1] - xs[i];
  const u = (x - xs[i]) / hi;
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
  const h10 = u ** 3 - 2 * u ** 2 + u;
  const h01 = -2 * u ** 3 + 3 * u ** 2;
  const h11 = u ** 3 - u ** 2;
  return h00 * ys[i] + h10 * hi * tang(i) + h01 * ys[i + 1] + h11 * hi * tang(i + 1);
}

export interface CameraRig {
  at: (pageT: number, elapsed: number) => void;
  resize: () => void;
  lookTarget: THREE.Vector3;
  readonly promptDepth: number;
}

export function createCameraRig(camera: THREE.PerspectiveCamera): CameraRig {
  let composeZ = 10.5;
  let promptDepth = 12.7;
  let wideDepth = 12.7;
  let centroid: [number, number] = [0, 0];
  let logoZ = 13.0;

  const buildKeys = (): CamKey[] => {
    const zChip = CHIP_Z + promptDepth;
    const zStage = Math.max(CHIP_Z + wideDepth + 5.2, 6.5);
    const zClose = zChip - promptDepth * 0.2;
    const zWeave = Math.max(5, zChip + 5);
    const bounceEntry: Omit<CamKey, 't' | 'c2'> = {
      p: [-1.4, 1.6, zStage + 1],
      l: [-1.2, 0.9, -0.8],
      fov: 35,
      roll: 0,
    };
    return [
      { t: 0, p: [0, 0, zChip], l: [0, 0, CHIP_Z], fov: 35, roll: 0 },
      { t: 23, p: [0, 0, zChip], l: [0, 0, CHIP_Z], fov: 35, roll: 0 },
      { t: 34, c2: true, p: [centroid[0] * 0.3, centroid[1] * 0.3 - 0.2, zClose], l: [centroid[0] * 0.45, centroid[1] * 0.45, CHIP_Z], fov: 35, roll: 0 },
      { t: 39.5, c2: true, p: [1.5, 0.3, zChip + 2.6], l: [0.2, -0.1, CHIP_Z + 5.5], fov: 35, roll: 0 },
      { t: 42.5, c2: true, p: [3.6, 0.8, zWeave], l: [0, 0.1, -3.4], fov: 35, roll: 0 },
      { t: 45.5, c2: true, p: [4.2, 1.3, lerp(zWeave, bounceEntry.p[2], 0.7)], l: [-0.3, 0.4, -2.3], fov: 35, roll: 0 },
      { t: 47.8, c2: true, p: [1.8, 1.65, lerp(zWeave, bounceEntry.p[2], 0.92)], l: [-0.8, 0.7, -1.4], fov: 35, roll: 0 },
      { t: 49.6, c2: true, ...bounceEntry },
      { t: 52.0, c2: true, p: [-2.4, 0.9, zStage + 0.6], l: [-0.9, 0.1, -0.2], fov: 35, roll: 0 },
      { t: 55.2, c2: true, p: [-1.9, 0.6, zStage + 0.8], l: [-0.2, 0.2, 0.5], fov: 35, roll: 0 },
      { t: 58.6, c2: true, p: [0.2, 0.95, zStage + 1.2], l: [0.7, 0.6, 1.2], fov: 35, roll: 0 },
      { t: 61.5, c2: true, p: [1.3, 0.9, zStage + 2.2], l: [0.5, 0.5, 0.8], fov: 35, roll: 0 },
      { t: 65.0, c2: true, p: [1.1, 0.5, lerp(zStage + 2.2, composeZ, 0.85)], l: [0, 0.2, 0], fov: 35, roll: 0 },
      { t: 72.0, c2: true, p: [0, 0, composeZ], l: [0, 0, 0], fov: 35, roll: 0 },
      { t: 75.5, p: [0, 0, composeZ], l: [0, 0, 0], fov: 35, roll: 0 },
      { t: 79.5, p: [0, LOGO_CENTER_Y, logoZ], l: [0, LOGO_CENTER_Y, 0], fov: 35, roll: 0 },
      { t: 100, p: [0, LOGO_CENTER_Y, logoZ], l: [0, LOGO_CENTER_Y, 0], fov: 35, roll: 0 },
    ];
  };

  let keys = buildKeys();
  let c2Data = {
    t0: 34,
    t1: 72,
    p: [() => 0, () => 0, () => 0] as ((t: number) => number)[],
    l: [() => 0, () => 0, () => 0] as ((t: number) => number)[],
  };

  const rebuildC2 = () => {
    const c2Keys = keys.filter((k) => k.c2);
    const ts = c2Keys.map((k) => k.t);
    c2Data = {
      t0: ts[0],
      t1: ts[ts.length - 1],
      p: [0, 1, 2].map((axis) => buildCubicSpline(ts, c2Keys.map((k) => k.p[axis]))),
      l: [0, 1, 2].map((axis) => buildCubicSpline(ts, c2Keys.map((k) => k.l[axis]))),
    };
  };
  rebuildC2();

  const lookTarget = new THREE.Vector3();

  const resize = () => {
    const asp = camera.aspect;
    const chip = getChipLayout(asp);
    promptDepth = chip.fitDist(asp, TAN_HALF_FOV);
    wideDepth = chip.fitDist(Math.max(asp, 1.25), TAN_HALF_FOV);
    centroid = chip.activeCentroid;
    composeZ = Math.max((6 * 0.56) / TAN_HALF_FOV, (POSTER_W * 0.6) / (TAN_HALF_FOV * asp));
    logoZ = Math.max((LOGO_SPAN_H * 1.5) / TAN_HALF_FOV, (LOGO_SPAN_W * 0.95) / (TAN_HALF_FOV * asp));
    keys = buildKeys();
    rebuildC2();
  };

  const at = (pageT: number, elapsed: number) => {
    const ts = keys.map((k) => k.t);
    const inC2 = pageT > c2Data.t0 && pageT < c2Data.t1;
    const pos: [number, number, number] = [0, 1, 2].map((ax) =>
      inC2 ? c2Data.p[ax](pageT) : evalHermite(ts, keys.map((k) => k.p[ax]), pageT)
    ) as [number, number, number];
    const look: [number, number, number] = [0, 1, 2].map((ax) =>
      inC2 ? c2Data.l[ax](pageT) : evalHermite(ts, keys.map((k) => k.l[ax]), pageT)
    ) as [number, number, number];
    const fov = evalHermite(ts, keys.map((k) => k.fov), pageT);
    const roll = evalHermite(ts, keys.map((k) => k.roll), pageT);

    // Responsive aspect pull-back on portrait/narrow viewports
    const orbitW = ease.smooth(pulseWindow(pageT, 42, 45, 62, 67));
    const weaveW = ease.smooth(pulseWindow(pageT, 42, 45, 47, 50.5));
    const zoomOut = lerp(1, Math.pow(Math.max(1, 1.3 / camera.aspect), lerp(0.12, 0.55, weaveW)), orbitW);
    if (zoomOut > 1.0001) {
      for (let ax = 0; ax < 3; ax++) pos[ax] = look[ax] + (pos[ax] - look[ax]) * zoomOut;
    }
    const yShift = orbitW * clamp((1 - camera.aspect) * 2.2, 0, 1.4);
    pos[1] -= yShift;
    look[1] -= yShift;

    // Subtle organic handheld camera drift (settles to rock-solid 0 for logo lockup)
    const drift = 0.04 * (1 - invLerp(pageT, 78, 80));
    pos[0] += Math.sin(elapsed * 0.31) * drift;
    pos[1] += Math.sin(elapsed * 0.23 + 1.3) * drift;

    camera.position.set(pos[0], pos[1], pos[2]);
    lookTarget.set(look[0], look[1], look[2]);
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(lookTarget);
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  };

  resize();

  return {
    at,
    resize,
    lookTarget,
    get promptDepth() {
      return promptDepth;
    },
  };
}
