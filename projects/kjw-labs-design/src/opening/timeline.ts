import type { Lang } from '../i18n';

export const TWO_PI = Math.PI * 2;

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const invLerp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a));
export const pulseWindow = (v: number, a: number, b: number, c: number, d: number): number =>
  Math.min(invLerp(v, a, b), 1 - invLerp(v, c, d));

export const ease = {
  in2: (x: number) => x * x,
  out2: (x: number) => 1 - (1 - x) * (1 - x),
  inOut2: (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  in3: (x: number) => x * x * x,
  out3: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut3: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  smooth: (x: number) => x * x * (3 - 2 * x),
};

export interface SeededRand {
  (): number;
  range: (lo: number, hi: number) => number;
  pick: <T>(arr: readonly T[]) => T;
  gauss: () => number;
}

export function createRand(seed = 1): SeededRand {
  let state = seed >>> 0;
  const fn = (() => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as SeededRand;

  fn.range = (lo: number, hi: number) => lo + (hi - lo) * fn();
  fn.pick = <T,>(arr: readonly T[]) => arr[(fn() * arr.length) | 0];
  fn.gauss = () => {
    let u = 0;
    let v = 0;
    while (!u) u = fn();
    while (!v) v = fn();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TWO_PI * v);
  };
  return fn;
}

/** Deterministic flicker fade for small poster elements during Stage 09 decay */
export function decayFlicker(progress: number, seed: number, width = 0.38): number {
  const r = clamp((progress - seed * (1 - width)) / width);
  if (r <= 0) return 1;
  if (r >= 1) return 0;
  return Math.random() < Math.pow(1 - r, 0.8) ? 0.55 + 0.45 * Math.random() : 0;
}

/** Controlled glitch-blink decay for large elements & typography */
export function decayHold(progress: number, seed: number, stillSec: number, width = 0.38): number {
  const r = clamp((progress - seed * (1 - width)) / width);
  if (r <= 0) return 1;
  if (r >= 1) return 0;
  if (stillSec <= 0) return decayFlicker(progress, seed, width);
  const base = Math.pow(1 - r, 0.8) * 0.78;
  const k = stillSec - seed * 0.12;
  if ((k > 0.06 && k < 0.12) || (k > 0.3 && k < 0.36)) return 0;
  if ((k >= 0.12 && k < 0.17) || (k >= 0.36 && k < 0.41)) return 1;
  return base;
}

/** Exact 84-second master opening timeline */
export const TIMELINE = {
  tokens: [3.0, 8.5] as [number, number],
  ids: [9.5, 15.0] as [number, number],
  embed: [15.0, 23.0] as [number, number],
  dissolve: [23.2, 26.6] as [number, number],
  expertWake: [25.2, 26.4, 29.2, 31.2] as [number, number, number, number],
  code: [39.5, 41.0, 64.0, 66.0] as [number, number, number, number],
  fieldReveal: [22.4, 31.0] as [number, number],
  expertLight: [27.0, 0.6] as [number, number],
  collapse: [65.0, 72.0] as [number, number],
  decay: [74.5, 79.0] as [number, number],
  logo: [76.0, 79.5] as [number, number],
  logoShift: [76.2, 80.0] as [number, number],
  wordmark: [76.7, 80.2] as [number, number],
  arc: [81.0, 83.0] as [number, number],
  term: [82.2, 83.4] as [number, number],
  sceneEnd: 80.5,
  end: 84.0,
};

/** Exact optical bounce kinematics schedule (Stage 07) */
export const BOUNCE_TIMING = {
  form: [44.2, 49.4] as [number, number],
  drop: [49.6, 51.0] as [number, number],
  r1: [51.0, 52.6] as [number, number],
  f1: [52.6, 53.9] as [number, number],
  r2: [53.9, 55.3] as [number, number],
  f2: [55.3, 56.5] as [number, number],
  r3: [56.5, 57.8] as [number, number],
  arc: [57.8, 59.4] as [number, number],
  grow: [59.4, 60.8] as [number, number],
};

export const RAIL_CHAPTERS = [
  { t: 0, num: '01', name: 'INTENT' },
  { t: 3, num: '02', name: 'AXIOMS' },
  { t: 9.5, num: '03', name: 'PARAMETERS' },
  { t: 15, num: '04', name: 'MATRIX' },
  { t: 23.2, num: '05', name: 'CORES' },
  { t: 38.5, num: '06', name: 'CONSTRUCT' },
  { t: 48.5, num: '07', name: 'LIGHT' },
  { t: 64, num: '08', name: 'COMPOSE' },
  { t: 74.5, num: '09', name: 'IDENTITY' },
] as const;

export const PARAM_CODES = [
  '0x245',
  '1.618',
  '60.00',
  '0x18D',
  '3.141',
  '0.618',
  '2.718',
  '0xFF0',
  '4.243',
  '1.414',
  '0x960',
  '0.382',
  '9.807',
  '0x07A',
  '0.016',
] as const;

export interface PromptSpec {
  prompt: string;
  tokens: string[];
  hot: Set<string>;
  lit: Set<string>;
  embedNote: string;
  addressee: string;
}

const SPECS: Record<Lang, PromptSpec> = {
  'zh-CN': {
    prompt: '用数学、光影与实时代码，将设计意图铸造为可触摸的空间体验。',
    tokens: ['用', '数学', '、', '光影', '与', '实时代码', '，', '将', '设计', '意图', '铸造', '为', '可触摸的', '空间体验', '。'],
    hot: new Set(['数学', '光影', '实时代码', '空间体验']),
    lit: new Set(['设计', '意图', '铸造', '可触摸的']),
    embedNote: '显示前 16 维',
    addressee: 'Design Manifesto:',
  },
  en: {
    prompt: 'Forging design intent into tactile spatial web craft with math, light, and code.',
    tokens: ['Forging', ' design', ' intent', ' into', ' tactile', ' spatial', ' web', ' craft', ' with', ' math,', ' light,', ' and', ' code.'],
    hot: new Set([' math,', ' light,', ' code.', ' spatial']),
    lit: new Set([' design', ' intent', ' tactile', ' craft']),
    embedNote: 'first 16 dims shown',
    addressee: 'Design Manifesto:',
  },
};

export function getPromptSpec(lang: Lang): PromptSpec {
  return SPECS[lang === 'en' ? 'en' : 'zh-CN'];
}

export function createStyleWriter() {
  const cache = new WeakMap<HTMLElement, Record<string, string>>();
  return (el: HTMLElement | null, prop: string, val: string | number) => {
    if (!el) return;
    let map = cache.get(el);
    if (!map) {
      map = {};
      cache.set(el, map);
    }
    const str = String(val);
    if (map[prop] !== str) {
      map[prop] = str;
      (el.style as unknown as Record<string, string>)[prop] = str;
    }
  };
}
