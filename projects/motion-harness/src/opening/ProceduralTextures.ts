import * as THREE from 'three';

/**
 * Generates high-craft procedural 2D Canvas textures matching the exact 3-tile surface atlas
 * (0: brushed porous architectural stone, 1: craggy high-contrast monochrome marble rock shards,
 * 2: organic speckle/grunge dust) plus the blazing granulated orange solar surface and the
 * Swiss mono poster typography overlay. Zero external network requests required.
 */

const TILE = 512;
const GUTTER = 24;
const CELL = TILE + GUTTER * 2;
const COUNT = 3;

export const SURFACE_ATLAS_METRICS = {
  TILE,
  GUTTER,
  WIDTH: CELL * COUNT,
  HEIGHT: CELL,
};

function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function periodicNoise(x: number, y: number, period: number, seed: number): number {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const fx = px - x0;
  const fy = py - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}

function fbmPeriodic(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicNoise(u * freq, v * freq, freq, seed + o * 31);
    norm += amp;
    amp *= 0.52;
    freq *= 2;
  }
  return sum / norm;
}

function ridgedPeriodic(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.55;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    const n = periodicNoise(u * freq, v * freq, freq, seed + o * 47);
    const r = 1 - Math.abs(n * 2 - 1);
    sum += amp * r * r;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function fillTileWithGutter(
  img: ImageData,
  tileIdx: number,
  sampleFn: (u: number, v: number) => number
) {
  const ox = tileIdx * CELL;
  const w = img.width;
  const data = img.data;

  // Fill core tile
  const core = new Uint8Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) {
    const v = y / TILE;
    for (let x = 0; x < TILE; x++) {
      const u = x / TILE;
      const val = Math.max(0, Math.min(255, Math.round(sampleFn(u, v) * 255)));
      core[y * TILE + x] = val;
    }
  }

  // Write core + mirrored/wrapped gutter for seamless hardware mipmaps & textureGrad
  for (let cy = 0; cy < CELL; cy++) {
    const sy = ((cy - GUTTER) % TILE + TILE) % TILE;
    for (let cx = 0; cx < CELL; cx++) {
      const sx = ((cx - GUTTER) % TILE + TILE) % TILE;
      const val = core[sy * TILE + sx];
      const idx = (cy * w + (ox + cx)) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
}

export function createSurfaceAtlasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SURFACE_ATLAS_METRICS.WIDTH;
  canvas.height = SURFACE_ATLAS_METRICS.HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(canvas.width, canvas.height);

  // Tile 0: Fine Architectural Concrete / Honed Stone (crisp mineral grain, no blurry blobs)
  fillTileWithGutter(img, 0, (u, v) => {
    const warp = fbmPeriodic(u, v, 6, 3, 101) * 0.09;
    const base = fbmPeriodic(u + warp, v - warp * 0.7, 10, 5, 113);
    const fine = fbmPeriodic(u, v, 48, 3, 127);
    const micro = hash2(Math.floor(u * TILE), Math.floor(v * TILE), 139);
    const vein = Math.pow(ridgedPeriodic(u + warp * 0.8, v - warp * 0.5, 6, 4, 151), 5.0) * 0.34;
    const fleck = micro > 0.992 ? 0.28 : micro < 0.01 ? -0.18 : (micro - 0.5) * 0.08;
    return Math.max(0.08, Math.min(1, base * 0.58 + fine * 0.36 + vein + fleck));
  });

  // Tile 1: Sharp Crystalline Fractured Monochrome Slate / Dark Marble Shards
  fillTileWithGutter(img, 1, (u, v) => {
    const wx = fbmPeriodic(u, v, 6, 3, 211) * 0.16;
    const wy = fbmPeriodic(u + 0.3, v + 0.7, 6, 3, 223) * 0.16;
    const r1 = ridgedPeriodic(u + wx, v + wy, 6, 6, 239);
    const r2 = ridgedPeriodic(u * 1.0 - wy * 0.7, v + wx * 0.7, 14, 5, 251);
    const r3 = ridgedPeriodic(u + wx * 0.3, v - wy * 0.3, 32, 3, 263);
    const facet = Math.pow(r1, 2.2) * 0.52 + Math.pow(r2, 2.6) * 0.42 + Math.pow(r3, 2.0) * 0.34;
    const grain = (hash2(Math.floor(u * TILE), Math.floor(v * TILE), 277) - 0.5) * 0.12;
    return Math.max(0, Math.min(1, (facet - 0.14) * 1.9 + grain));
  });

  // Tile 2: Subtle Organic Micro-Dust & Film Hairlines (replaces overly bright dots)
  fillTileWithGutter(img, 2, (u, v) => {
    const px = Math.floor(u * TILE);
    const py = Math.floor(v * TILE);
    const h = hash2(px, py, 307);
    const cloud = fbmPeriodic(u, v, 10, 3, 313);
    let val = Math.max(0, cloud - 0.65) * 0.32;
    if (h > 0.9975) val = Math.min(1, val + 0.62);
    else if (h > 0.992) val = Math.min(1, val + 0.2);
    return val;
  });

  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  return tex;
}

export function createSunTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const wx = fbmPeriodic(u, v, 5, 3, 401) * 0.18;
      const wy = fbmPeriodic(u + 0.4, v + 0.2, 5, 3, 419) * 0.18;
      const plasma = fbmPeriodic(u + wx, v + wy, 8, 5, 431);
      const gran = ridgedPeriodic(u + wy * 0.5, v - wx * 0.5, 16, 3, 443);
      const t = Math.max(0, Math.min(1, plasma * 0.72 + gran * 0.38));

      // Fiery textured vermilion-orange granulation (dark burnt orange -> blazing tangerine -> bright amber)
      const dx = (u - 0.5) * 2;
      const dy = (v - 0.5) * 2;
      const limb = Math.max(0.62, 1 - Math.sqrt(dx * dx + dy * dy) * 0.32);

      const r = Math.min(255, Math.round((195 + t * 65) * limb));
      const g = Math.min(255, Math.round((42 + Math.pow(t, 1.35) * 145) * limb));
      const b = Math.min(255, Math.round((8 + Math.pow(t, 2.4) * 58) * limb));

      const idx = (y * size + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

export const POSTER_W = 4.243;
export const POSTER_H = 6.0;
export const TYPE_LINE_STEP = 0.105;

export interface TypeBlockSpec {
  x: number;
  y: number;
  lines: string[];
  rule?: boolean;
  orangeRule?: boolean;
  small?: boolean;
}

export const POSTER_TYPE_BLOCKS: TypeBlockSpec[] = [
  { x: -1.86, y: 2.4, lines: ['FROM', 'ONE', 'SENTENCE', 'TO MOTION'], rule: true },
  { x: -1.86, y: -1.15, lines: ['L00', 'L01', 'L02', '///'], small: true },
  { x: 1.2, y: 2.95, lines: ['PROMPT', 'TOKEN', 'EMBED', 'EXPERT', 'MOTION'], rule: true },
  { x: 1.25, y: -1.15, lines: ['INTENT', 'CODE', 'FRAME', 'MOTION'], rule: true },
  { x: -1.86, y: -1.95, lines: ['CREATIVITY', 'IN MOTION'], rule: true, orangeRule: true },
  { x: 1.25, y: -1.85, lines: ['ONE AGENT', 'EVERY', 'FRAME'], rule: true },
  { x: 1.25, y: -2.3, lines: ['IDEAS', 'SYSTEMS', 'AGENTS'], rule: true },
];

export function createTypeOverlayTexture(): THREE.CanvasTexture {
  const scale = 1024 / POSTER_W;
  const h = Math.round(POSTER_H * scale);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const toX = (x: number) => (x + POSTER_W / 2) * scale;
  const toY = (y: number) => (POSTER_H / 2 - y) * scale;

  const drawTracked = (text: string, x: number, y: number, size: number, track: number, color: string) => {
    ctx.font = `500 ${size}px "SF Mono", "JetBrains Mono", Menlo, monospace`;
    ctx.fillStyle = color;
    let cur = x;
    for (const ch of text) {
      ctx.fillText(ch, cur, y);
      cur += ctx.measureText(ch).width + size * track;
    }
  };

  ctx.textBaseline = 'alphabetic';
  for (const blk of POSTER_TYPE_BLOCKS) {
    const fs = (blk.small ? 0.045 : 0.052) * scale;
    blk.lines.forEach((line, idx) => {
      drawTracked(line, toX(blk.x), toY(blk.y - (idx + 0.72) * TYPE_LINE_STEP), fs, 0.62, 'rgba(232,232,230,0.86)');
    });
    if (blk.rule) {
      ctx.fillStyle = blk.orangeRule ? '#ff6a1a' : 'rgba(232,232,230,0.75)';
      ctx.fillRect(
        toX(blk.x),
        toY(blk.y - blk.lines.length * TYPE_LINE_STEP - 0.06),
        0.16 * scale,
        Math.max(1.5, 0.008 * scale)
      );
    }
  }

  drawTracked('帧驭', toX(-1.86), toY(-2.72), 0.11 * scale, 0.3, 'rgba(240,240,238,0.92)');
  drawTracked('MOTION HARNESS', toX(-1.86), toY(-2.86), 0.04 * scale, 0.7, 'rgba(232,232,230,0.6)');
  drawTracked('/ 01', toX(1.5), toY(-2.8), 0.06 * scale, 0.6, 'rgba(240,240,238,0.9)');
  ctx.fillStyle = 'rgba(240,240,238,0.7)';
  ctx.fillRect(toX(1.88), toY(-2.78), 0.24 * scale, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  return tex;
}
