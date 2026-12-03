import { clamp, lerp, smoothstep } from '../math/mat4.ts';

export const TERRAIN_HALF = 5.2;
export const TERRAIN_SIZE = TERRAIN_HALF * 2.0;

/**
 * Deterministic 2D hash matching the GLSL shader implementation bit-for-bit in structure.
 */
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uz = fz * fz * (3.0 - 2.0 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

function fbm(x: number, z: number): number {
  let sum = 0.0;
  let amp = 0.52;
  let px = x;
  let pz = z;
  for (let i = 0; i < 4; i++) {
    sum += amp * (valueNoise(px, pz) * 2.0 - 1.0);
    // Slight domain rotation matching GLSL FBM
    const nx = px * 1.62 - pz * 1.21 + 3.1;
    const nz = px * 1.21 + pz * 1.62 + 1.7;
    px = nx;
    pz = nz;
    amp *= 0.48;
  }
  return sum;
}

function ridgedFbm(x: number, z: number): number {
  let sum = 0.0;
  let amp = 0.56;
  let px = x;
  let pz = z;
  for (let i = 0; i < 4; i++) {
    const n = 1.0 - Math.abs(valueNoise(px, pz) * 2.0 - 1.0);
    sum += amp * n * n;
    const nx = px * 1.74 - pz * 1.12 + 5.2;
    const nz = px * 1.12 + pz * 1.74 + 2.4;
    px = nx;
    pz = nz;
    amp *= 0.46;
  }
  return sum;
}

/**
 * Shared procedural mountain heightfield (synchronized mathematically with GLSL Terrain Shader).
 * Evaluates base geological relief in world units for a given (wx, wz) and 4-epoch blend weights.
 */
export function evaluateBaseTerrain(
  wx: number,
  wz: number,
  epochWeights: readonly [number, number, number, number]
): number {
  const [wInk, wMercury, wSilk, wAurora] = epochWeights;

  // Classical asymmetric Eastern Shan-Shui peak architecture:
  // 1) Dominant Northern Main Peak (主峰)
  const dx1 = wx + 1.45;
  const dz1 = wz + 1.55;
  const mainPeak = 1.18 * Math.exp(-(dx1 * dx1 * 0.24 + dz1 * dz1 * 0.34));

  // 2) Sweeping Eastern Companion Ridge (远山脊)
  const ridgeCurve = wz + 0.55 - 0.32 * Math.sin(wx * 0.65);
  const dx2 = wx - 1.85;
  const eastRidge = 0.78 * Math.exp(-(dx2 * dx2 * 0.16 + ridgeCurve * ridgeCurve * 0.55));

  // 3) Foreground Flanking Foothills framing the central resonant basin
  const dx3 = wx - 2.25;
  const dz3 = wz - 2.1;
  const southEastFoothill = 0.54 * Math.exp(-(dx3 * dx3 * 0.38 + dz3 * dz3 * 0.42));

  const dx4 = wx + 2.45;
  const dz4 = wz - 1.75;
  const southWestFoothill = 0.46 * Math.exp(-(dx4 * dx4 * 0.35 + dz4 * dz4 * 0.38));

  // Central acoustic amphitheater valley depression
  const dvx = wx - 0.05;
  const dvz = wz - 0.65;
  const valleyDip = -0.28 * Math.exp(-(dvx * dvx * 0.32 + dvz * dvz * 0.35));

  const macro = mainPeak + eastRidge + southEastFoothill + southWestFoothill + valleyDip;
  const detailRidge = ridgedFbm(wx * 0.46 + 1.7, wz * 0.46 - 0.9);
  const detailSmooth = fbm(wx * 0.42 - 0.5, wz * 0.42 + 1.2);

  // Epoch I: Sharp calligraphic Shan-Shui ridges
  const hInk = macro * 1.05 + detailRidge * 0.58 + detailSmooth * 0.14 - 0.24;

  // Epoch II: Smooth fluid meniscus & mercury basin
  const hMercury = macro * 0.68 + detailSmooth * 0.24 + 0.12 * Math.sin(wx * 0.6) * Math.cos(wz * 0.6) - 0.06;

  // Epoch III: Taut catenary silk membrane with gentle harmonic folds
  const hSilk = macro * 0.78 + detailSmooth * 0.28 + 0.09 * Math.sin(wx * 1.1 + wz * 0.7) - 0.10;

  // Epoch IV: Steep jagged magnetosphere peaks
  const hAurora = macro * 1.18 + detailRidge * 0.72 + Math.abs(detailSmooth) * 0.18 - 0.30;

  let h = hInk * wInk + hMercury * wMercury + hSilk * wSilk + hAurora * wAurora;

  // Organic rounded-plate boundary taper toward zero at perimeter
  const edgeBox = Math.max(Math.abs(wx), Math.abs(wz)) / TERRAIN_HALF;
  const edgeRad = Math.hypot(wx, wz) / (TERRAIN_HALF * 1.18);
  const edgeMetric = lerp(edgeBox, edgeRad, 0.35);
  const mask = 1.0 - smoothstep(0.72, 0.99, edgeMetric);

  return clamp(h * mask, -1.6, 2.8);
}

export function evaluateTerrainMask(wx: number, wz: number): number {
  const edgeBox = Math.max(Math.abs(wx), Math.abs(wz)) / TERRAIN_HALF;
  const edgeRad = Math.hypot(wx, wz) / (TERRAIN_HALF * 1.18);
  const edgeMetric = lerp(edgeBox, edgeRad, 0.35);
  return 1.0 - smoothstep(0.72, 0.99, edgeMetric);
}

export function evaluateAudioTremor(
  wx: number,
  wz: number,
  timeSec: number,
  audioBands: readonly [number, number, number, number]
): number {
  const mask = evaluateTerrainMask(wx, wz);
  const bassLift = audioBands[0] * 0.11 * Math.exp(-(wx * wx + wz * wz) * 0.08);
  const midHarmonic =
    audioBands[1] *
    0.042 *
    Math.sin(wx * 2.1 + timeSec * 3.4) *
    Math.cos(wz * 1.9 - timeSec * 2.6);
  const airMicro =
    audioBands[3] * 0.018 * Math.sin(Math.hypot(wx, wz) * 5.6 - timeSec * 6.5);
  return (bassLift + midHarmonic + airMicro) * mask;
}

export function evaluateTotalTerrain(
  wx: number,
  wz: number,
  epochWeights: readonly [number, number, number, number],
  waveHeight: number,
  timeSec: number,
  audioBands: readonly [number, number, number, number]
): number {
  const mask = evaluateTerrainMask(wx, wz);
  const base = evaluateBaseTerrain(wx, wz, epochWeights);
  const tremor = evaluateAudioTremor(wx, wz, timeSec, audioBands);
  return base + waveHeight * (0.28 + 0.72 * mask) + tremor;
}

/**
 * Compute surface normal at (wx, wz) using central finite differences.
 */
export function evaluateTerrainNormal(
  wx: number,
  wz: number,
  epochWeights: readonly [number, number, number, number],
  waveSampler?: (x: number, z: number) => number
): [number, number, number] {
  const eps = 0.06;
  const sampleTotal = (x: number, z: number) =>
    evaluateBaseTerrain(x, z, epochWeights) + (waveSampler ? waveSampler(x, z) : 0.0);

  const hL = sampleTotal(wx - eps, wz);
  const hR = sampleTotal(wx + eps, wz);
  const hD = sampleTotal(wx, wz - eps);
  const hU = sampleTotal(wx, wz + eps);

  const nx = hL - hR;
  const ny = 2.0 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1.0;
  return [nx / len, ny / len, nz / len];
}
