import { appState, getSpectrum } from './state';

/**
 * GOOGLE NEON — Interactive Audio-Reactive WebGL2 Optical Resonance Lab
 * 4 Live Procedural Shaders driven by real-time 64-bin Web Audio FFT Texture + User Uniforms:
 *   0: PRISM INTERFEROMETER (Optical wave diffraction grating)
 *   1: MAGNETIC FERROFLUID (3D Raymarched liquid-metal spikes)
 *   2: QUANTUM CYMATICS (Exact Chladni standing-wave eigenmodes)
 *   3: KERR GRAVITATIONAL LENSING (Relativistic black hole photon ring & accretion disk)
 */

export type LabShaderMode = 'prism' | 'ferrofluid' | 'cymatics' | 'lensing';

export interface LabParams {
  mode: LabShaderMode;
  dispersion: number; // 0..1
  entropy: number;    // 0..1
  viscosity: number;  // 0..1
  resonance: number;  // 0..1
}

const VERT = `#version 300 es
precision highp float;
const vec2 P[3] = vec2[](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = P[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uFFT; // 64x1 R8 live FFT spectrum
uniform vec2 uRes;
uniform float uTime;
uniform int uMode;
uniform vec2 uPointer;     // 0..1 inside canvas
uniform float uRipple;     // 0..1 click ripple pulse
uniform vec2 uRipplePos;   // 0..1
uniform float uDispersion;
uniform float uEntropy;
uniform float uViscosity;
uniform float uResonance;
uniform vec4 uAudio;
uniform vec3 uColPrimary;
uniform vec3 uColSecondary;
uniform vec3 uColAccent;

#define PI 3.14159265359

mat2 rot(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

float fftAt(float x) {
  return texture(uFFT, vec2(clamp(x, 0.0, 1.0), 0.5)).r;
}

vec3 spectralRamp(float t) {
  t = fract(t);
  if (t < 0.333) return mix(uColPrimary, uColSecondary, t * 3.0);
  if (t < 0.666) return mix(uColSecondary, uColAccent, (t - 0.333) * 3.0);
  return mix(uColAccent, uColPrimary, (t - 0.666) * 3.0);
}

// MODE 0: Optical Wave Diffraction & Prismatic Interferometer
vec3 renderPrism(vec2 p, vec2 ptr) {
  float t = uTime * (0.65 + uViscosity * 0.9);
  vec3 col = vec3(0.015, 0.018, 0.032);

  float bass = uAudio.x + fftAt(0.08) * 0.65;
  float mid = uAudio.y + fftAt(0.35) * 0.65;

  // Multi-source optical interference waves
  vec2 s1 = ptr;
  vec2 s2 = vec2(cos(t * 0.7) * 0.55, sin(t * 0.9) * 0.45);
  vec2 s3 = vec2(-cos(t * 0.52) * 0.5, -sin(t * 0.64) * 0.52);

  float freq = 14.0 + uEntropy * 22.0 + bass * 8.0;
  float phaseShift = uDispersion * 0.85;

  for (int ch = 0; ch < 3; ch++) {
    float f = freq + float(ch - 1) * phaseShift * 2.2;
    float d1 = length(p - s1);
    float d2 = length(p - s2);
    float d3 = length(p - s3);
    float w =
      sin(d1 * f - t * 3.8) / (0.35 + d1 * 1.8) +
      sin(d2 * f * 0.9 - t * 3.1) / (0.45 + d2 * 1.6) +
      sin(d3 * f * 1.15 - t * 2.6) / (0.45 + d3 * 1.6);

    float specBand = fftAt(clamp(length(p) * 0.55, 0.0, 0.95));
    w += sin(atan(p.y, p.x) * (4.0 + floor(uResonance * 8.0)) + t * 2.0) * (0.28 + specBand * 0.75);

    float caustic = pow(abs(w) * 0.42, 2.2) * (0.9 + uResonance * 1.1 + mid * 0.7);
    if (ch == 0) col += uColPrimary * caustic;
    else if (ch == 1) col += uColSecondary * caustic;
    else col += uColAccent * caustic;
  }

  // Luminous interference node highlights
  float ring = exp(-abs(length(p - ptr) - (0.22 + bass * 0.25)) * 18.0);
  col += vec3(1.1, 1.05, 1.0) * ring * 0.65;
  return col;
}

// MODE 1: Raymarched 3D Magnetic Ferrofluid Spikes
float mapFerro(vec3 p, vec2 ptr) {
  float t = uTime * (0.8 + uViscosity * 1.1);
  vec3 q = p;
  q.xz *= rot(t * 0.35 + ptr.x * 1.4);
  q.yz *= rot(t * 0.24 - ptr.y * 1.2);

  float r = length(q);
  float freq = 5.5 + uEntropy * 7.5;
  float ang = atan(q.y, q.x);
  float fftMod = fftAt(fract(abs(ang) / PI)) * 0.28 + uAudio.x * 0.22;

  // Ferrofluid magnetic Rosensweig instability spikes
  float spikes = sin(q.x * freq + t) * sin(q.y * freq - t * 1.1) * sin(q.z * freq + t * 0.8);
  spikes = pow(max(0.0, abs(spikes)), 0.75) * sign(spikes);
  float amp = (0.14 + uResonance * 0.24 + fftMod);

  return r - (0.82 + spikes * amp);
}

vec3 ferroNormal(vec3 p, vec2 ptr) {
  vec2 e = vec2(0.0025, -0.0025);
  return normalize(
    e.xyy * mapFerro(p + e.xyy, ptr) +
    e.yyx * mapFerro(p + e.yyx, ptr) +
    e.yxy * mapFerro(p + e.yxy, ptr) +
    e.xxx * mapFerro(p + e.xxx, ptr)
  );
}

vec3 renderFerrofluid(vec2 p, vec2 ptr) {
  vec3 ro = vec3(0.0, 0.0, 2.55);
  vec3 rd = normalize(vec3(p, -1.55));
  float t = 0.0;
  bool hit = false;
  float glow = 0.0;

  for (int i = 0; i < 52; i++) {
    vec3 pos = ro + rd * t;
    float d = mapFerro(pos, ptr);
    glow += 0.006 / (0.06 + abs(d) * 3.0);
    if (d < 0.0025) {
      hit = true;
      break;
    }
    if (t > 5.0) break;
    t += d * 0.7;
  }

  vec3 col = vec3(0.014, 0.018, 0.03) + mix(uColPrimary, uColAccent, 0.5) * glow * 0.28;
  if (hit) {
    vec3 pos = ro + rd * t;
    vec3 N = ferroNormal(pos, ptr);
    vec3 V = -rd;
    float NdotV = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.0);

    vec3 L1 = normalize(vec3(0.8, 0.7, 0.6));
    vec3 L2 = normalize(vec3(-0.7, -0.5, 0.5));
    float s1 = pow(max(dot(reflect(-L1, N), V), 0.0), 64.0);
    float s2 = pow(max(dot(reflect(-L2, N), V), 0.0), 28.0);

    // Iridescent oil-slick liquid metal chrome
    vec3 irid = spectralRamp(NdotV * (1.2 + uDispersion * 2.2) + uTime * 0.12);
    col = vec3(0.03, 0.035, 0.05) + irid * (0.28 + fresnel * 1.45);
    col += vec3(1.4, 1.35, 1.3) * s1 * 1.1;
    col += uColAccent * s2 * 0.95;
  }
  return col;
}

// MODE 2: Exact Quantum Chladni Standing-Wave Cymatics
vec3 renderCymatics(vec2 p, vec2 ptr) {
  float t = uTime * (0.45 + uViscosity * 0.75);
  vec2 q = p * (1.18 + 0.15 * sin(t * 0.6));
  q *= rot(t * 0.12 + ptr.x * 0.6);

  float m = 2.0 + floor(uEntropy * 5.0) + ptr.x * 2.2;
  float n = 3.0 + floor(uResonance * 6.0) + ptr.y * 2.2;
  float bass = uAudio.x + fftAt(0.12) * 0.85;
  float treble = uAudio.z + fftAt(0.65) * 0.85;

  // Exact 2D square/circular plate eigenmode superposition
  float waveA = cos(n * PI * q.x) * cos(m * PI * q.y) - cos(m * PI * q.x) * cos(n * PI * q.y);
  float waveB = sin((m + 1.0) * PI * q.x + t) * cos((n - 1.0) * PI * q.y)
              + cos((n + 1.0) * PI * q.x) * sin((m - 1.0) * PI * q.y - t);
  float chladni = mix(waveA, waveB, 0.35 + 0.35 * sin(t * 0.8) + treble * 0.35);

  // Nodal lines where standing wave amplitude crosses zero -> luminous glowing sand grains
  float nodal = exp(-abs(chladni) * (14.0 - bass * 6.0));
  float harmonicRing = exp(-abs(sin(chladni * 5.0 + t * 2.0)) * 9.0) * 0.45;

  // Radial circular aperture mask
  float rad = length(p);
  float plate = smoothstep(1.05, 0.92, rad);

  // Chromatic split across nodal curves
  float chromaShift = uDispersion * 0.12;
  vec3 c1 = uColPrimary * exp(-abs(chladni + chromaShift) * 16.0);
  vec3 c2 = uColSecondary * nodal;
  vec3 c3 = uColAccent * exp(-abs(chladni - chromaShift) * 16.0);

  vec3 col = vec3(0.012, 0.015, 0.026);
  col += (c1 + c2 + c3 + spectralRamp(rad * 0.8 + t * 0.2) * harmonicRing) * plate * (1.25 + bass * 0.9);
  // Subtle harmonic bezel ring
  col += uColAccent * exp(-abs(rad - 0.95) * 65.0) * 0.65;
  return col;
}

// MODE 3: Relativistic Kerr Black Hole & Gravitational Lensing
vec3 renderLensing(vec2 p, vec2 ptr) {
  float t = uTime * (0.7 + uViscosity * 1.1);
  vec2 c = p - ptr * 0.45;
  float r = length(c);
  float ang = atan(c.y, c.x);

  float rs = 0.24 + uAudio.x * 0.055; // Schwarzschild event horizon radius
  float einsteinR = rs * (1.58 + uResonance * 0.25);

  // Gravitational light deflection bending background star/plasma field
  vec2 bent = c * (1.0 - (rs * rs) / max(r * r, 0.015));
  float swirl = ang + (2.6 + uEntropy * 3.0) / (r + 0.18) - t * 1.6;

  // Relativistic swirling accretion disk with spiral plasma density waves
  float diskNoise =
    0.5 + 0.5 * sin(swirl * 3.0 + r * 14.0 - t * 3.2) *
    (0.6 + 0.4 * cos(swirl * 7.0 - r * 22.0 + t * 2.1));
  float fftBoost = 0.7 + fftAt(clamp((r - rs) * 1.2, 0.0, 0.95)) * 1.3;

  // Tilted elliptical accretion ring + warped top/bottom photon lensing arches
  vec2 diskP = c * rot(0.28);
  float flatDisk = exp(-abs(diskP.y * 5.2) / (0.35 + abs(diskP.x))) * smoothstep(rs * 0.9, rs * 1.35, r) * exp(-r * 1.55);
  float photonRing = exp(-pow((r - einsteinR) * (18.0 - uDispersion * 6.0), 2.0));
  float innerRim = exp(-pow((r - rs * 1.06) * 32.0, 2.0));

  // Relativistic Doppler beaming (left side hotter/blue-shifted, right side red-shifted)
  float doppler = clamp(0.5 + 0.5 * cos(ang + 0.6), 0.0, 1.0);
  vec3 beamCol = mix(uColPrimary, uColAccent, doppler);
  vec3 hotCore = mix(uColSecondary, vec3(1.15, 1.1, 1.05), 0.65);

  vec3 col = vec3(0.01, 0.012, 0.022);
  // Real gravitationally lensed procedural cosmic starfield + Einstein nebula
  vec2 starCell = floor(bent * 9.0);
  vec2 starLocal = fract(bent * 9.0) - 0.5;
  float h1 = fract(sin(dot(starCell, vec2(127.1, 311.7))) * 43758.5453);
  float h2 = fract(sin(dot(starCell, vec2(269.5, 183.3))) * 43758.5453);
  vec2 starOffset = (vec2(h1, h2) - 0.5) * 0.72;
  float starDist = length(starLocal - starOffset);
  float starBright = smoothstep(0.075, 0.0, starDist) * step(0.42, h1) * (0.6 + 0.4 * sin(uTime * 2.5 + h2 * 30.0));
  col += mix(vec3(0.85, 0.92, 1.0), uColAccent, h2) * starBright * 1.15;

  col += beamCol * flatDisk * (0.9 + diskNoise * 1.8) * fftBoost;
  col += mix(uColPrimary, hotCore, 0.55) * photonRing * (1.35 + diskNoise * 0.9) * fftBoost;
  col += hotCore * innerRim * 1.8;

  // Pure black event horizon interior
  float horizonMask = smoothstep(rs * 0.94, rs * 1.04, r);
  col *= horizonMask;

  return col;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  vec2 p = (vUv - 0.5) * 2.0 * aspect;
  vec2 ptr = (uPointer - 0.5) * 2.0 * aspect;

  // Interactive harmonic tap ripple wave
  if (uRipple > 0.005) {
    vec2 rOrigin = (uRipplePos - 0.5) * 2.0 * aspect;
    float d = length(p - rOrigin);
    float wave = exp(-pow((d - (1.0 - uRipple) * 1.6) * 14.0, 2.0)) * uRipple;
    p += normalize(p - rOrigin + 0.001) * wave * 0.08;
  }

  vec3 col;
  if (uMode == 0) col = renderPrism(p, ptr);
  else if (uMode == 1) col = renderFerrofluid(p, ptr);
  else if (uMode == 2) col = renderCymatics(p, ptr);
  else col = renderLensing(p, ptr);

  // Subtle live bottom FFT spectral equalizer bar overlay embedded right inside the optical glass
  float fftVal = fftAt(vUv.x);
  if (vUv.y < 0.14) {
    float barY = vUv.y / 0.14;
    float barMask = smoothstep(fftVal + 0.04, fftVal - 0.02, barY);
    float seg = step(0.18, fract(vUv.x * 64.0));
    col += spectralRamp(vUv.x) * barMask * seg * 0.38;
  }

  // ACES-lite filmic tone curve
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

export class CymaticsLabEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private fftTexture: WebGLTexture | null = null;
  private fftData = new Uint8Array(64);

  public params: LabParams = {
    mode: 'prism',
    dispersion: 0.68,
    entropy: 0.52,
    viscosity: 0.55,
    resonance: 0.72,
  };

  private pointer = { x: 0.5, y: 0.5 };
  private smoothPtr = { x: 0.5, y: 0.5 };
  private ripple = 0;
  private ripplePos = { x: 0.5, y: 0.5 };
  private simTime = 0;
  private visible = true;
  private onPluck?: (nx: number, ny: number) => void;

  private colors = {
    primary: [1.0, 0.239, 0.122],
    secondary: [1.0, 0.722, 0.0],
    accent: [0.0, 0.898, 1.0],
  };

  constructor(canvas: HTMLCanvasElement, onPluck?: (nx: number, ny: number) => void) {
    this.canvas = canvas;
    this.onPluck = onPluck;
    this.init();
  }

  private init(): void {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;
    this.gl = gl;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('[CymaticsLab Shader Error]', gl.getShaderInfoLog(sh));
      }
      return sh;
    };

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[CymaticsLab Link Error]', gl.getProgramInfoLog(prog));
      return;
    }
    this.prog = prog;

    const names = [
      'uFFT', 'uRes', 'uTime', 'uMode', 'uPointer', 'uRipple', 'uRipplePos',
      'uDispersion', 'uEntropy', 'uViscosity', 'uResonance', 'uAudio',
      'uColPrimary', 'uColSecondary', 'uColAccent',
    ];
    for (const n of names) this.uniforms[n] = gl.getUniformLocation(prog, n);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    // 64x1 R8 FFT texture
    this.fftTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 64, 1, 0, gl.RED, gl.UNSIGNED_BYTE, this.fftData);

    this.bindEvents();
    this.resize();
  }

  private bindEvents(): void {
    const el = this.canvas;
    const updatePtr = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      this.pointer.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      this.pointer.y = 1.0 - Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    };
    el.addEventListener('pointermove', (e) => {
      updatePtr(e);
      if (e.buttons === 1 && this.onPluck) {
        this.ripple = Math.max(this.ripple, 0.55);
        this.ripplePos = { ...this.pointer };
      }
    });
    el.addEventListener('pointerdown', (e) => {
      updatePtr(e);
      this.ripple = 1.0;
      this.ripplePos = { ...this.pointer };
      this.onPluck?.(this.pointer.x, this.pointer.y);
    });
  }

  public setVisible(v: boolean): void {
    this.visible = v;
  }

  public updateFFT(bins: Uint8Array | null): void {
    if (bins && bins.length >= 64) {
      for (let i = 0; i < 64; i++) {
        this.fftData[i] = bins[i];
      }
    } else {
      // Synthetic harmonic wave when audio synth is idle so the optical analyzer always breathes
      for (let i = 0; i < 64; i++) {
        const x = i / 64;
        const v =
          0.32 +
          0.26 * Math.sin(x * 10.0 - this.simTime * 2.8) +
          0.18 * Math.cos(x * 22.0 + this.simTime * 4.1) +
          0.15 * Math.exp(-Math.pow((x - this.smoothPtr.x) * 6.0, 2.0));
        this.fftData[i] = Math.max(0, Math.min(255, Math.floor(v * 210)));
      }
    }
  }

  public resize(): void {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  public render(rawDt: number, fftBins: Uint8Array | null): void {
    if (!this.gl || !this.prog || !this.visible) return;
    this.resize();
    const gl = this.gl;
    const dt = Math.min(rawDt, 0.033) * appState.timeScale;
    this.simTime += dt;

    this.smoothPtr.x += (this.pointer.x - this.smoothPtr.x) * Math.min(1, rawDt * 8.0);
    this.smoothPtr.y += (this.pointer.y - this.smoothPtr.y) * Math.min(1, rawDt * 8.0);
    this.ripple = Math.max(0, this.ripple - rawDt * 1.15);

    const spec = getSpectrum();
    const lr = Math.min(1, rawDt * 4.5);
    for (let i = 0; i < 3; i++) {
      this.colors.primary[i] += (spec.primaryRGB[i] - this.colors.primary[i]) * lr;
      this.colors.secondary[i] += (spec.secondaryRGB[i] - this.colors.secondary[i]) * lr;
      this.colors.accent[i] += (spec.accentRGB[i] - this.colors.accent[i]) * lr;
    }

    this.updateFFT(fftBins);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 1, gl.RED, gl.UNSIGNED_BYTE, this.fftData);
    gl.uniform1i(this.uniforms.uFFT, 0);

    const modeMap: Record<LabShaderMode, number> = {
      prism: 0,
      ferrofluid: 1,
      cymatics: 2,
      lensing: 3,
    };

    gl.uniform2f(this.uniforms.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uniforms.uTime, this.simTime);
    gl.uniform1i(this.uniforms.uMode, modeMap[this.params.mode]);
    gl.uniform2f(this.uniforms.uPointer, this.smoothPtr.x, this.smoothPtr.y);
    gl.uniform1f(this.uniforms.uRipple, this.ripple);
    gl.uniform2f(this.uniforms.uRipplePos, this.ripplePos.x, this.ripplePos.y);
    gl.uniform1f(this.uniforms.uDispersion, this.params.dispersion);
    gl.uniform1f(this.uniforms.uEntropy, this.params.entropy);
    gl.uniform1f(this.uniforms.uViscosity, this.params.viscosity);
    gl.uniform1f(this.uniforms.uResonance, this.params.resonance);
    gl.uniform4f(
      this.uniforms.uAudio,
      appState.audio.bass,
      appState.audio.mid,
      appState.audio.treble,
      appState.audio.energy
    );
    gl.uniform3fv(this.uniforms.uColPrimary, this.colors.primary);
    gl.uniform3fv(this.uniforms.uColSecondary, this.colors.secondary);
    gl.uniform3fv(this.uniforms.uColAccent, this.colors.accent);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
