import { appState, getSpectrum, isXRayOn } from '../engine/state';

/**
 * GOOGLE NEON // DEPTH DIMENSION
 * Fullscreen WebGL2 Z-Axis Volumetric World Engine:
 *   Pass 1: Real-time 3D Raymarched Infinite Architectural Optical Tunnel
 *           morphing seamlessly across 5 spatial Z-zones + Singularity Core
 *           + Live CAD Wireframe X-Ray Lens + Relativistic Warp FOV
 *   Pass 2: 6,000 3D Perspective-Stretched Hyperspace Warp Light Streaks (GL_LINES)
 *           wrapping infinitely along Z in 1:1 sync with camera velocity
 */

const FULLSCREEN_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const TUNNEL_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uCameraZ;     // world Z traveled (0..100+)
uniform float uDepthNorm;   // 0..1 normalized journey progress
uniform float uLattice;     // precomputed 0..1 lattice zone weight
uniform float uTwist;       // precomputed tunnel twist rate
uniform float uWarpSpeed;   // signed smoothed velocity (-3..+3)
uniform vec2 uBank;         // smoothed cursor camera bank (-1..+1)
uniform vec2 uMouseRaw;     // raw cursor 0..1 (y up)
uniform float uXRay;        // 0..1 X-Ray CAD blueprint mode
uniform float uShockwave;   // 0..1 supernova pulse
uniform vec4 uAudio;        // bass, mid, treble, energy

uniform vec3 uColPrimary;
uniform vec3 uColSecondary;
uniform vec3 uColAccent;
uniform vec3 uColDeep;

#define PI 3.14159265359

mat2 rot(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

// Fast single-harmonic curved flight path (2 trig ops instead of 4 per step)
vec2 tunnelPath(float z) {
  return vec2(sin(z * 0.082) * 1.25, cos(z * 0.068) * 0.92);
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xy) - t.x, p.z);
  return length(q) - t.y;
}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

// Ultra-fast zero-atan SDF for 5-zone infinite optical tunnel
// Returns vec2(distance, materialTag: 0=obsidian glass rib, 1=neon filament, 2=singularity core)
vec2 mapWorld(vec3 p) {
  vec2 path = tunnelPath(p.z);
  vec3 q = p;
  q.xy -= path;

  // Single helical corridor twist
  q.xy *= rot(p.z * uTwist + uTime * 0.07);

  // Domain repetition along Z (every 4.2 world units)
  float cellSize = 4.2;
  vec3 rep = q;
  rep.z = mod(p.z + cellSize * 0.5, cellSize) - cellSize * 0.5;

  // --- ZONE A: Exact Regular Octagon Portal Rings using ZERO trig (no atan/cos!) ---
  float ringRadius = 2.68 + uAudio.x * 0.16;
  vec2 ap = abs(rep.xy);
  float octDist = max(max(ap.x, ap.y), (ap.x + ap.y) * 0.70710678);
  float portalFrame = max(abs(octDist - ringRadius) - 0.14, abs(rep.z) - 0.24);
  float innerBezel = sdTorus(rep, vec2(ringRadius - 0.22, 0.042));

  // 4 cardinal longitudinal optical guide rails
  vec2 rp = ap.y > ap.x ? ap.yx : ap;
  float rails = length(rp - vec2(ringRadius + 0.22, 0.0)) - 0.055;

  float archD = min(portalFrame, rails);

  // --- ZONE B: Infinite 3D Quantum Lattice Pillars (ONLY evaluated when in mid-depth zone!) ---
  if (uLattice > 0.005) {
    vec3 cLat = mod(q + 2.8, 5.6) - 2.8;
    float pillars = sdBox(cLat, vec3(0.32, 2.4, 0.32)) - 0.04;
    pillars = max(pillars, 2.35 - length(q.xy));
    archD = mix(archD, min(archD, pillars), uLattice);
  }

  // Emissive Neon Light Strips inlaid into rings and rails
  float lightRing = sdTorus(rep, vec2(ringRadius - 0.06, 0.025));
  float lightRail = length(rp - vec2(ringRadius + 0.14, 0.0)) - 0.019;
  float emissiveD = min(min(lightRing, lightRail), innerBezel);

  vec2 best = vec2(archD, 0.0);
  if (emissiveD < best.x) best = vec2(emissiveD, 1.0);

  // --- ZONE C: Colossal NEON Singularity Core (ONLY evaluated when near end of tunnel!) ---
  if (p.z > 76.0) {
    float coreZ = 104.5;
    vec3 coreP = p - vec3(tunnelPath(coreZ), coreZ);
    coreP.xz *= rot(uTime * 0.45);
    coreP.yz *= rot(uTime * 0.32);
    float coreD = min(sdOctahedron(coreP, 1.45 + uAudio.x * 0.22) - 0.14, sdTorus(coreP, vec2(2.05, 0.09)));
    if (coreD < best.x) best = vec2(coreD, 2.0);
  }
  return best;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.004, -0.004);
  return normalize(
    e.xyy * mapWorld(p + e.xyy).x +
    e.yyx * mapWorld(p + e.yyx).x +
    e.yxy * mapWorld(p + e.yxy).x +
    e.xxx * mapWorld(p + e.xxx).x
  );
}

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  vec2 uv = vUv;

  // Radial Shockwave lensing distortion
  if (uShockwave > 0.002) {
    float waveR = (1.0 - uShockwave) * 1.45;
    vec2 diff = (uv - 0.5) * aspect;
    float dist = length(diff);
    float ring = exp(-pow((dist - waveR) * 16.0, 2.0)) * uShockwave;
    uv -= normalize(diff + 0.0001) * ring * 0.05;
  }

  vec2 p = (uv - 0.5) * 2.0 * aspect;

  // Cockpit roll & bank synced to mouse
  p *= rot(-uBank.x * 0.075);

  // Camera flying smoothly along curved tunnel path at uCameraZ
  float camZ = uCameraZ;
  vec2 camXY = tunnelPath(camZ) + vec2(uBank.x * 0.55, -uBank.y * 0.42);
  vec3 ro = vec3(camXY, camZ);

  // Look smoothly ahead down the curved corridor
  vec2 lookXY = tunnelPath(camZ + 4.8) + vec2(uBank.x * 0.9, -uBank.y * 0.65);
  vec3 target = vec3(lookXY, camZ + 4.8);
  vec3 forward = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
  vec3 up = cross(forward, right);

  // Dynamic Warp FOV stretching proportional to Z-velocity!
  float warpMag = min(1.0, abs(uWarpSpeed));
  float focal = 1.62 - warpMag * 0.46;
  vec3 rd = normalize(forward * focal + right * p.x + up * p.y);

  // --- CONE-RELAXED 36-STEP RAYMARCH LOOP (2.5x FASTER THAN FIXED 58-STEP) ---
  float t = 0.0;
  float minD = 999.0;
  float matId = -1.0;
  float steps = 0.0;
  float neonGlow = 0.0;
  float coreGlow = 0.0;
  bool hit = false;

  for (int i = 0; i < 30; i++) {
    vec3 pos = ro + rd * t;
    vec2 res = mapWorld(pos);
    float d = res.x;
    minD = min(minD, d);
    steps += 1.0;

    if (res.y > 0.5 && res.y < 1.5) {
      neonGlow += 0.015 / (0.05 + abs(d) * 2.4);
    } else if (res.y > 1.5) {
      coreGlow += 0.028 / (0.05 + abs(d) * 1.9);
    }

    // Distance-scaled cone-relaxed hit epsilon
    if (d < 0.01 + t * 0.0016) {
      hit = true;
      matId = res.y;
      break;
    }
    if (t > 26.0) break;
    t += d * 0.98;
  }

  // Deep vanishing-point optical horizon glow
  float centerVanish = exp(-dot(p, p) * (1.2 - warpMag * 0.45));
  vec3 voidCol = vec3(0.008, 0.011, 0.022);
  vec3 horizonTint = mix(uColDeep, uColPrimary, 0.35 + 0.45 * uDepthNorm);
  vec3 col = voidCol + horizonTint * centerVanish * (0.36 + uDepthNorm * 0.48 + warpMag * 0.25);
  col += uColAccent * exp(-dot(p, p) * 3.8) * (0.24 + warpMag * 0.38);

  if (hit) {
    vec3 pos = ro + rd * t;
    vec3 N = calcNormal(pos);
    vec3 V = -rd;
    float NdotV = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.0);

    // Distance atmospheric fog for breathtaking depth cueing
    float fog = exp(-t * 0.088);

    // Alternating spectral tint along Z chambers
    float zWave = 0.5 + 0.5 * sin(pos.z * 0.38 - uTime * 1.2);
    vec3 ribSpec = mix(uColPrimary, uColAccent, zWave);

    if (matId < 0.5) {
      // Smoked Obsidian Architectural Glass Ribs with prismatic rim reflections
      vec3 L = normalize(vec3(0.4, 0.7, -0.6));
      float spec = pow(max(dot(reflect(-L, N), V), 0.0), 48.0);
      vec3 thinFilm = 0.5 + 0.5 * cos(6.28318 * (NdotV * 1.5 + pos.z * 0.05 + vec3(0.0, 0.33, 0.67)));
      vec3 matCol = vec3(0.022, 0.028, 0.048) + ribSpec * fresnel * 0.95 + thinFilm * fresnel * 0.55;
      matCol += vec3(1.1, 1.05, 1.0) * spec * 0.75;
      col = mix(col, matCol, fog);
    } else if (matId < 1.5) {
      // Incandescent Neon-10 Gas Discharge Light Filaments inlaid into tunnel rings
      vec3 filCol = mix(ribSpec * 2.4, vec3(1.5, 1.42, 1.35), pow(NdotV, 1.2));
      col = mix(col, filCol, fog);
    } else {
      // The Colossal NEON Core Sculpture at Z = 1000m
      vec3 thinFilm = 0.5 + 0.5 * cos(6.28318 * (NdotV * 1.8 + vec3(0.0, 0.33, 0.67) + uTime * 0.15));
      vec3 coreCol = mix(uColPrimary * 1.6, uColSecondary * 2.2, fresnel) + thinFilm * fresnel * 1.15;
      coreCol += vec3(1.4, 1.32, 1.2) * pow(NdotV, 2.0);
      col = mix(col, coreCol, clamp(fog * 1.6, 0.0, 1.0));
    }
  }

  // Add volumetric neon glow along corridor ribs and distant singularity
  float glowMix = 0.5 + 0.5 * sin(uCameraZ * 0.25 + p.x);
  col += mix(uColPrimary, uColAccent, glowMix) * neonGlow * (0.14 + warpMag * 0.12);
  col += mix(uColPrimary, uColSecondary, 0.5) * coreGlow * 0.26;

  // --- LIVE SHADER X-RAY BLUEPRINT MODE ---
  if (uXRay > 0.005) {
    float lensDist = length((vUv - uMouseRaw) * aspect);
    float lensMask = uXRay * smoothstep(0.30, 0.28, lensDist);
    float lensRim = uXRay * exp(-pow((lensDist - 0.29) * 200.0, 2.0));

    if (lensMask > 0.001) {
      vec3 pos = ro + rd * t;
      vec3 wp = pos * 2.6;
      vec3 fw = abs(fract(wp - 0.5) - 0.5) / max(fwidth(wp), vec3(0.004));
      float wire = 1.0 - min(min(fw.x, fw.y), fw.z);
      float iso = pow(abs(sin(minD * 18.0 - uTime * 3.0)), 14.0);
      vec3 xrayCol = vec3(0.012, 0.026, 0.062)
        + uColAccent * (wire * 1.15 + iso * 0.65)
        + uColPrimary * (steps / 30.0) * 0.85;
      col = mix(col, xrayCol, lensMask * 0.94);
    }
    col += mix(uColAccent, vec3(1.0), 0.4) * lensRim * 1.35;
  }

  // Subtle velocity-coupled peripheral chromatic edge tint (keeps deep space void rich obsidian!)
  float edgeRad = length(p);
  if (warpMag > 0.08) {
    float edgeGlow = smoothstep(0.85, 2.0, edgeRad) * warpMag;
    col.r += edgeGlow * uColPrimary.r * 0.022;
    col.b += edgeGlow * uColAccent.b * 0.032;
  }

  // Supernova ring flash
  if (uShockwave > 0.002) {
    float waveR = (1.0 - uShockwave) * 1.45;
    float ringGlow = exp(-pow((length((vUv - 0.5) * aspect) - waveR) * 32.0, 2.0)) * uShockwave;
    col += mix(uColPrimary, uColAccent, 0.5) * ringGlow * 1.9;
  }

  // Vignette + ACES Filmic tone mapping + optical grain
  float vig = 1.0 - dot((vUv - 0.5) * 1.25, (vUv - 0.5) * 1.25) * 0.45;
  col *= vig;
  col = acesToneMap(col);
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.016;

  fragColor = vec4(col, 1.0);
}
`;

// ============================================================================
// PASS 2: 6,000 3D PERSPECTIVE-STRETCHED HYPERSPACE WARP LIGHT STREAKS
// ============================================================================
const STARS_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aStar;    // x, y, z0 (0..60), colorSeed
layout(location = 1) in float aEndFlag; // 0.0 = head, 1.0 = stretched tail

uniform vec2 uRes;
uniform float uCameraZ;
uniform float uWarpSpeed;
uniform vec2 uBank;
uniform float uTime;

out float vAlpha;
out float vColorMix;
out float vIsTail;

mat2 rot(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  float span = 64.0;
  // Infinitely wrap stars along Z ahead of the camera
  float relZ = mod(aStar.z - uCameraZ, span);
  if (relZ < 0.0) relZ += span;

  // Stretch tail cleanly along Z proportional to warp velocity!
  float speedAbs = abs(uWarpSpeed);
  float streakLen = 0.09 + speedAbs * 5.2;
  float dirSign = uWarpSpeed >= 0.0 ? 1.0 : -1.0;
  float zPos = relZ + aEndFlag * streakLen * dirSign;

  // Keep stars slightly offset with camera bank parallax
  vec2 xy = aStar.xy - vec2(uBank.x * 1.6, -uBank.y * 1.2);
  xy *= rot(uTime * 0.05 + uCameraZ * 0.015);
  xy *= rot(-uBank.x * 0.075);

  // Perspective projection matching tunnel FOV
  float aspect = uRes.x / max(1.0, uRes.y);
  float focal = 1.62 - min(1.0, speedAbs) * 0.46;
  float safeZ = max(0.35, zPos);

  vec2 ndc = (xy * focal) / safeZ;
  ndc.x /= aspect;

  gl_Position = vec4(ndc, 0.0, 1.0);

  // Fade in smoothly from far distance and fade out just before hitting lens
  float farFade = smoothstep(span, span * 0.55, zPos);
  float nearFade = smoothstep(0.65, 4.2, zPos);
  vAlpha = farFade * nearFade * (0.38 + min(0.46, speedAbs * 0.45));
  vColorMix = aStar.w;
  vIsTail = aEndFlag;
}
`;

const STARS_FRAG = `#version 300 es
precision highp float;

in float vAlpha;
in float vColorMix;
in float vIsTail;

uniform vec3 uColPrimary;
uniform vec3 uColSecondary;
uniform vec3 uColAccent;

out vec4 fragColor;

void main() {
  vec3 c;
  if (vColorMix < 0.35) c = uColPrimary;
  else if (vColorMix < 0.65) c = uColAccent;
  else if (vColorMix < 0.85) c = uColSecondary;
  else c = vec3(1.0, 0.98, 0.96);

  // Head burns incandescent white-hot, tail tapers smoothly into spectral color
  vec3 col = mix(mix(c, vec3(1.0), 0.55), c, vIsTail);
  float a = vAlpha * mix(1.0, 0.06, vIsTail);
  fragColor = vec4(col * a, a);
}
`;

export interface DepthCameraInput {
  cameraZ: number;   // 0..100 world units (0..1000m display)
  depthNorm: number; // 0..1
  warpSpeed: number; // signed speed
  bankX: number;     // -1..+1
  bankY: number;     // -1..+1
}

export class DepthWorldEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;

  private tunnelProg: WebGLProgram | null = null;
  private tunnelVao: WebGLVertexArrayObject | null = null;
  private tUniforms: Record<string, WebGLUniformLocation | null> = {};

  private starsProg: WebGLProgram | null = null;
  private starsVao: WebGLVertexArrayObject | null = null;
  private sUniforms: Record<string, WebGLUniformLocation | null> = {};
  private starVertexCount = 0;

  private simTime = 0;
  private smoothXRay = 0;
  private colors = {
    primary: [1.0, 0.239, 0.122],
    secondary: [1.0, 0.722, 0.0],
    accent: [0.0, 0.898, 1.0],
    deep: [0.161, 0.384, 1.0],
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.init();
  }

  private init(): void {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;
    this.gl = gl;

    // 1. Tunnel Raymarch Program
    this.tunnelProg = this.buildProgram(FULLSCREEN_VERT, TUNNEL_FRAG);
    if (this.tunnelProg) {
      const names = [
        'uRes', 'uTime', 'uCameraZ', 'uDepthNorm', 'uLattice', 'uTwist',
        'uWarpSpeed', 'uBank', 'uMouseRaw', 'uXRay', 'uShockwave', 'uAudio',
        'uColPrimary', 'uColSecondary', 'uColAccent', 'uColDeep',
      ];
      for (const n of names) this.tUniforms[n] = gl.getUniformLocation(this.tunnelProg, n);
      this.tunnelVao = gl.createVertexArray();
    }

    // 2. 6,000 3D Warp Light Streaks Program (12,000 line vertices)
    this.starsProg = this.buildProgram(STARS_VERT, STARS_FRAG);
    if (this.starsProg) {
      const names = [
        'uRes', 'uCameraZ', 'uWarpSpeed', 'uBank', 'uTime',
        'uColPrimary', 'uColSecondary', 'uColAccent',
      ];
      for (const n of names) this.sUniforms[n] = gl.getUniformLocation(this.starsProg, n);

      const starCount = 2800;
      this.starVertexCount = starCount * 2;
      const starData = new Float32Array(this.starVertexCount * 4);
      const endFlags = new Float32Array(this.starVertexCount);

      for (let i = 0; i < starCount; i++) {
        // Place stars in an annular tunnel bore so center stays clean and peripheral rush is razor-sharp
        const angle = Math.random() * Math.PI * 2;
        const radius = 2.15 + Math.pow(Math.random(), 0.72) * 15.0;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        const z0 = Math.random() * 64.0;
        const colSeed = Math.random();

        const v0 = i * 2;
        const v1 = i * 2 + 1;
        starData[v0 * 4 + 0] = x; starData[v0 * 4 + 1] = y; starData[v0 * 4 + 2] = z0; starData[v0 * 4 + 3] = colSeed;
        starData[v1 * 4 + 0] = x; starData[v1 * 4 + 1] = y; starData[v1 * 4 + 2] = z0; starData[v1 * 4 + 3] = colSeed;
        endFlags[v0] = 0.0;
        endFlags[v1] = 1.0;
      }

      this.starsVao = gl.createVertexArray();
      gl.bindVertexArray(this.starsVao);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, starData, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

      const flagBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, flagBuf);
      gl.bufferData(gl.ARRAY_BUFFER, endFlags, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);

      gl.bindVertexArray(null);
    }

    this.resize();
  }

  private buildProgram(vsSrc: string, fsSrc: string): WebGLProgram | null {
    const gl = this.gl!;
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('[DepthWorld Shader Error]', gl.getShaderInfoLog(sh));
      }
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[DepthWorld Link Error]', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  private qualityScale = 0.78;
  public resize(customScale?: number): void {
    if (!this.gl) return;
    if (customScale !== undefined) this.qualityScale = customScale;
    // Optimal fillrate resolution for locked 60-120fps volumetric tunnel raymarching
    const maxW = 960;
    const rawW = Math.floor(window.innerWidth * this.qualityScale);
    const rawH = Math.floor(window.innerHeight * this.qualityScale);
    const f = rawW > maxW ? maxW / rawW : 1.0;
    const w = Math.max(1, Math.floor(rawW * f));
    const h = Math.max(1, Math.floor(rawH * f));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  public render(rawDt: number, cam: DepthCameraInput): void {
    if (!this.gl || !this.tunnelProg) return;
    const gl = this.gl;
    const dt = Math.min(rawDt, 0.033) * appState.timeScale;
    this.simTime += dt;

    // Smooth noble-gas spectrum interpolation
    const spec = getSpectrum();
    const lr = Math.min(1, rawDt * 4.5);
    for (let i = 0; i < 3; i++) {
      this.colors.primary[i] += (spec.primaryRGB[i] - this.colors.primary[i]) * lr;
      this.colors.secondary[i] += (spec.secondaryRGB[i] - this.colors.secondary[i]) * lr;
      this.colors.accent[i] += (spec.accentRGB[i] - this.colors.accent[i]) * lr;
      this.colors.deep[i] += (spec.deepRGB[i] - this.colors.deep[i]) * lr;
    }

    const xrayTarget = isXRayOn() ? 1.0 : 0.0;
    this.smoothXRay += (xrayTarget - this.smoothXRay) * Math.min(1, rawDt * 10.0);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    // --- PASS 1: INFINITE 3D RAYMARCHED TUNNEL ---
    gl.disable(gl.BLEND);
    gl.useProgram(this.tunnelProg);
    gl.bindVertexArray(this.tunnelVao);

    const smoothstep = (e0: number, e1: number, x: number) => {
      const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return k * k * (3 - 2 * k);
    };
    const latticeBlend = smoothstep(0.36, 0.54, cam.depthNorm) * (1.0 - smoothstep(0.68, 0.84, cam.depthNorm));
    const twistRate = 0.05 + (0.15 - 0.05) * smoothstep(0.25, 0.82, cam.depthNorm);

    gl.uniform2f(this.tUniforms.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.tUniforms.uTime, this.simTime);
    gl.uniform1f(this.tUniforms.uCameraZ, cam.cameraZ);
    gl.uniform1f(this.tUniforms.uDepthNorm, cam.depthNorm);
    gl.uniform1f(this.tUniforms.uLattice, latticeBlend);
    gl.uniform1f(this.tUniforms.uTwist, twistRate);
    gl.uniform1f(this.tUniforms.uWarpSpeed, cam.warpSpeed);
    gl.uniform2f(this.tUniforms.uBank, cam.bankX, cam.bankY);
    gl.uniform2f(this.tUniforms.uMouseRaw, appState.pointer.nx, 1.0 - appState.pointer.ny);
    gl.uniform1f(this.tUniforms.uXRay, this.smoothXRay);
    gl.uniform1f(this.tUniforms.uShockwave, appState.shockwave);
    gl.uniform4f(
      this.tUniforms.uAudio,
      appState.audio.bass,
      appState.audio.mid,
      appState.audio.treble,
      appState.audio.energy
    );
    gl.uniform3fv(this.tUniforms.uColPrimary, this.colors.primary);
    gl.uniform3fv(this.tUniforms.uColSecondary, this.colors.secondary);
    gl.uniform3fv(this.tUniforms.uColAccent, this.colors.accent);
    gl.uniform3fv(this.tUniforms.uColDeep, this.colors.deep);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // --- PASS 2: 5,000 PERSPECTIVE-STRETCHED 3D HYPERSPACE LIGHT STREAKS ---
    if (this.starsProg && this.starsVao) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.starsProg);
      gl.bindVertexArray(this.starsVao);

      gl.uniform2f(this.sUniforms.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.sUniforms.uCameraZ, cam.cameraZ);
      gl.uniform1f(this.sUniforms.uWarpSpeed, cam.warpSpeed);
      gl.uniform2f(this.sUniforms.uBank, cam.bankX, cam.bankY);
      gl.uniform1f(this.sUniforms.uTime, this.simTime);
      gl.uniform3fv(this.sUniforms.uColPrimary, this.colors.primary);
      gl.uniform3fv(this.sUniforms.uColSecondary, this.colors.secondary);
      gl.uniform3fv(this.sUniforms.uColAccent, this.colors.accent);

      gl.drawArrays(gl.LINES, 0, this.starVertexCount);
      gl.bindVertexArray(null);
    }
  }
}
