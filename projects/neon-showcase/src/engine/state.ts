export type GasSpectrumId = 'neon' | 'argon' | 'xenon' | 'krypton';

export interface GasSpectrum {
  id: GasSpectrumId;
  symbol: string;
  atomicNumber: number;
  atomicMass: string;
  name: string;
  wavelengths: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  deepHex: string;
  primaryRGB: [number, number, number];
  secondaryRGB: [number, number, number];
  accentRGB: [number, number, number];
  deepRGB: [number, number, number];
}

export const GAS_SPECTRA: Record<GasSpectrumId, GasSpectrum> = {
  neon: {
    id: 'neon',
    symbol: 'Ne',
    atomicNumber: 10,
    atomicMass: '20.1797 u',
    name: 'NEON VERMILION',
    wavelengths: '640.2nm · 585.2nm · 540.0nm',
    primaryHex: '#FF3D1F',
    secondaryHex: '#FFB800',
    accentHex: '#00E5FF',
    deepHex: '#2962FF',
    primaryRGB: [1.0, 0.239, 0.122],
    secondaryRGB: [1.0, 0.722, 0.0],
    accentRGB: [0.0, 0.898, 1.0],
    deepRGB: [0.161, 0.384, 1.0],
  },
  argon: {
    id: 'argon',
    symbol: 'Ar',
    atomicNumber: 18,
    atomicMass: '39.948 u',
    name: 'ARGON ULTRAVIOLET',
    wavelengths: '811.5nm · 451.1nm · 415.9nm',
    primaryHex: '#9D4EDD',
    secondaryHex: '#38BDF8',
    accentHex: '#F472B6',
    deepHex: '#4338CA',
    primaryRGB: [0.616, 0.306, 0.867],
    secondaryRGB: [0.22, 0.741, 0.973],
    accentRGB: [0.957, 0.447, 0.714],
    deepRGB: [0.263, 0.22, 0.792],
  },
  xenon: {
    id: 'xenon',
    symbol: 'Xe',
    atomicNumber: 54,
    atomicMass: '131.293 u',
    name: 'XENON CHERENKOV',
    wavelengths: '467.1nm · 462.4nm · 450.1nm',
    primaryHex: '#00E5FF',
    secondaryHex: '#60A5FA',
    accentHex: '#A78BFA',
    deepHex: '#1D4ED8',
    primaryRGB: [0.0, 0.898, 1.0],
    secondaryRGB: [0.376, 0.647, 0.98],
    accentRGB: [0.655, 0.545, 0.98],
    deepRGB: [0.114, 0.306, 0.847],
  },
  krypton: {
    id: 'krypton',
    symbol: 'Kr',
    atomicNumber: 36,
    atomicMass: '83.798 u',
    name: 'KRYPTON SOLAR',
    wavelengths: '587.1nm · 557.0nm · 431.9nm',
    primaryHex: '#F59E0B',
    secondaryHex: '#10B981',
    accentHex: '#FEF08A',
    deepHex: '#047857',
    primaryRGB: [0.961, 0.62, 0.043],
    secondaryRGB: [0.063, 0.725, 0.506],
    accentRGB: [0.996, 0.941, 0.541],
    deepRGB: [0.016, 0.471, 0.341],
  },
};

export interface AppState {
  spectrumId: GasSpectrumId;
  timeScale: number;
  xrayActive: boolean;
  xrayHold: boolean;
  audioEnabled: boolean;
  gravityHold: number; // 0..1 smoothed hold strength
  isPointerDown: boolean;
  shockwave: number; // 0..1 decays over time
  shockwaveOrigin: [number, number]; // normalized 0..1
  pointer: { x: number; y: number; vx: number; vy: number; nx: number; ny: number };
  scroll: { y: number; progress: number; velocity: number; smoothVelocity: number };
  audio: { bass: number; mid: number; treble: number; energy: number };
  fps: number;
  frameTimeMs: number;
  listeners: Set<() => void>;
}

export const appState: AppState = {
  spectrumId: 'neon',
  timeScale: 1.0,
  xrayActive: false,
  xrayHold: false,
  audioEnabled: false,
  gravityHold: 0,
  isPointerDown: false,
  shockwave: 0,
  shockwaveOrigin: [0.5, 0.5],
  pointer: { x: 0, y: 0, vx: 0, vy: 0, nx: 0.5, ny: 0.5 },
  scroll: { y: 0, progress: 0, velocity: 0, smoothVelocity: 0 },
  audio: { bass: 0, mid: 0, treble: 0, energy: 0 },
  fps: 60,
  frameTimeMs: 16.6,
  listeners: new Set(),
};

export function getSpectrum(): GasSpectrum {
  return GAS_SPECTRA[appState.spectrumId];
}

export function isXRayOn(): boolean {
  return appState.xrayActive || appState.xrayHold;
}

export function notifyState(): void {
  for (const fn of appState.listeners) fn();
}

export function setSpectrum(id: GasSpectrumId): void {
  if (appState.spectrumId === id) return;
  appState.spectrumId = id;
  applySpectrumCSS(GAS_SPECTRA[id]);
  notifyState();
}

export function applySpectrumCSS(s: GasSpectrum): void {
  const root = document.documentElement;
  root.style.setProperty('--neon-primary', s.primaryHex);
  root.style.setProperty('--neon-secondary', s.secondaryHex);
  root.style.setProperty('--neon-accent', s.accentHex);
  root.style.setProperty('--neon-deep', s.deepHex);
  root.style.setProperty(
    '--neon-primary-rgb',
    `${Math.round(s.primaryRGB[0] * 255)}, ${Math.round(s.primaryRGB[1] * 255)}, ${Math.round(s.primaryRGB[2] * 255)}`
  );
  root.style.setProperty(
    '--neon-accent-rgb',
    `${Math.round(s.accentRGB[0] * 255)}, ${Math.round(s.accentRGB[1] * 255)}, ${Math.round(s.accentRGB[2] * 255)}`
  );
}

export function triggerShockwave(nx = appState.pointer.nx, ny = appState.pointer.ny): void {
  appState.shockwave = 1.0;
  appState.shockwaveOrigin = [nx, ny];
  notifyState();
}

export function setTimeScale(scale: number): void {
  appState.timeScale = scale;
  notifyState();
}

export function toggleXRay(force?: boolean): void {
  appState.xrayActive = force !== undefined ? force : !appState.xrayActive;
  document.body.classList.toggle('xray-mode', isXRayOn());
  notifyState();
}
