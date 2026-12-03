export type ActId = 'act-1' | 'act-2' | 'act-3' | 'act-4' | 'act-5';

export type RoomModeState = 'uncalibrated' | 'calibrated';

export type SilkBandId = 'sub' | 'mid' | 'air';

export type ChamberPresetId = 'studio' | 'nordic' | 'sanctuary';

export type ScaleMode = 'pentatonic' | 'lydian' | 'hirajoshi';

export interface CameraKeyframe {
  yaw: number;
  pitch: number;
  dist: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

export interface ThemeKeyframe {
  bgRgb: readonly [number, number, number];
  accentHex: string;
  accentRgb: readonly [number, number, number];
  polarity: 'light' | 'dark';
  epochWeights: readonly [number, number, number, number];
  contourDensity: number;
  act5Dim: number;
}

export interface HeroMetric {
  value: string;
  unit?: string;
  label: string;
  detail: string;
}

export interface RoomComparisonState {
  id: RoomModeState;
  toggleLabel: string;
  statusTag: string;
  headline: string;
  summary: string;
  metrics: readonly {
    label: string;
    value: string;
    note: string;
  }[];
  waveTurbulence: number;
  damping: number;
  tension: number;
}

export interface SpatialPatent {
  code: string;
  title: string;
  description: string;
}

export interface SilkBandSpec {
  id: SilkBandId;
  tabFreq: string;
  tabName: string;
  bandRange: string;
  headline: string;
  description: string;
  metrics: readonly {
    label: string;
    value: string;
  }[];
  /** Curve highlight center in normalized log-frequency 0..1 */
  focusNorm: number;
  /** Shader weights [sub, mid, air] */
  shaderWeights: readonly [number, number, number];
  contourDensity: number;
  damping: number;
  tension: number;
  waveScale: number;
}

export interface ChamberPreset {
  id: ChamberPresetId;
  name: string;
  enName: string;
  rt60: string;
  description: string;
  scaleMode: ScaleMode;
  tintRgb: readonly [number, number, number];
  damping: number;
  tension: number;
  reverbSend: number;
  delaySend: number;
  dryGain: number;
}

export interface SpecCategory {
  code: string;
  title: string;
  enTitle: string;
  rows: readonly {
    label: string;
    value: string;
  }[];
}

export interface ActDescriptor {
  id: ActId;
  index: number;
  numeral: string;
  navLabel: string;
  eyebrow: string;
  title: string;
  camera: CameraKeyframe;
  theme: ThemeKeyframe;
}

export interface AudioTelemetry {
  unlocked: boolean;
  enabled: boolean;
  rms: number;
  bands: [number, number, number, number];
  spectrum: Float32Array;
  activeFreqHz: number;
  activeNoteName: string;
  activeVoices: number;
  chargeLevel: number;
}

export interface PointerSurfaceState {
  active: boolean;
  overTerrain: boolean;
  inChamber: boolean;
  screenX: number;
  screenY: number;
  wx: number;
  wy: number;
  wz: number;
  u: number;
  v: number;
  speed: number;
  pressing: boolean;
  charge: number;
  elevationMeters: number;
  freqHz: number;
  noteName: string;
}
