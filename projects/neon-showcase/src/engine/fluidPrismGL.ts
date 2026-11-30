import { appState, getSpectrum, isXRayOn } from './state';

/**
 * GOOGLE NEON — Fullscreen WebGL2 Multi-Pass Navier-Stokes Fluid Dynamics
 * + Real-Time 3D Raymarched Optical Prism with 5-Wavelength Chromatic Dispersion
 * + Live Scroll-Morphing SDF Sculpture + Shader X-Ray Iso-Contour Lens
 */

const BASE_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const SPLAT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTarget;
uniform float uAspect;
uniform vec2 uPoint;
uniform vec3 uValue;
uniform float uRadius;
void main() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  float splat = exp(-dot(p, p) / uRadius);
  vec3 base = texture(uTarget, vUv).xyz;
  fragColor = vec4(base + splat * uValue, 1.0);
}
`;

const CURL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).y;
  float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).y;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).x;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).x;
  float vorticity = R - L - T + B;
  fragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
}
`;

const VORTICITY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform vec2 uTexelSize;
uniform float uCurlStrength;
uniform float uDt;
void main() {
  float L = texture(uCurl, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uCurl, vUv + vec2(uTexelSize.x, 0.0)).x;
  float T = texture(uCurl, vUv + vec2(0.0, uTexelSize.y)).x;
  float B = texture(uCurl, vUv - vec2(0.0, uTexelSize.y)).x;
  float C = texture(uCurl, vUv).x;

  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + 0.0001;
  force *= uCurlStrength * C;
  force.y *= -1.0;

  vec2 vel = texture(uVelocity, vUv).xy;
  vel += force * uDt;
  vel = clamp(vel, -60.0, 60.0);
  fragColor = vec4(vel, 0.0, 1.0);
}
`;

const DIVERGENCE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
  vec2 C = texture(uVelocity, vUv).xy;
  if (vUv.x - uTexelSize.x < 0.0) L = -C.x;
  if (vUv.x + uTexelSize.x > 1.0) R = -C.x;
  if (vUv.y + uTexelSize.y > 1.0) T = -C.y;
  if (vUv.y - uTexelSize.y < 0.0) B = -C.y;
  float div = 0.5 * (R - L + T - B);
  fragColor = vec4(div, 0.0, 0.0, 1.0);
}
`;

const PRESSURE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexelSize;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
  float div = texture(uDivergence, vUv).x;
  float p = (L + R + B + T - div) * 0.25;
  fragColor = vec4(p, 0.0, 0.0, 1.0);
}
`;

const GRADIENT_SUBTRACT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
  vec2 vel = texture(uVelocity, vUv).xy;
  vel -= vec2(R - L, T - B);
  fragColor = vec4(vel, 0.0, 1.0);
}
`;

const ADVECT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexelSize;
uniform float uDt;
uniform float uDissipation;
void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec2 coord = vUv - uDt * vel * uTexelSize;
  vec4 result = texture(uSource, coord);
  float decay = 1.0 + uDissipation * uDt;
  fragColor = result / decay;
}
`;

const CLEAR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
uniform float uValue;
void main() {
  fragColor = uValue * texture(uTexture, vUv);
}
`;

/**
 * Main Real-Time 3D Raymarched Optical Prism + Navier-Stokes Fluid Compositor
 * Features:
 * - True 5-wavelength Snell's Law Chromatic Dispersion
 * - Scroll-choreographed SDF morphing (Optical Gyro-Prism -> Octa-Lattice -> Warp Core -> Harmonic Ferrofluid)
 * - Interactive Gravity Well Singularity collapse on pointer hold
 * - Live Shader X-Ray Iso-Contour Lens around cursor
 * - Velocity-coupled optical aberration, supernova shockwave lensing & ACES Filmic tone mapping
 */
const DISPLAY_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uDye;
uniform sampler2D uVelocity;
uniform int uHasFluid;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uMouse;       // smoothed 0..1 (y up)
uniform vec2 uMouseRaw;    // immediate cursor 0..1 (y up)
uniform float uScroll;     // 0..1 page scroll progress
uniform float uScrollVel;  // smoothed scroll velocity
uniform float uGravity;    // 0..1 hold collapse
uniform float uShockwave;  // 0..1 shockwave phase
uniform vec2 uShockOrigin; // 0..1 (y up)
uniform float uXRay;       // 0..1 X-Ray lens intensity
uniform vec4 uAudio;       // bass, mid, treble, energy

uniform vec3 uColPrimary;
uniform vec3 uColSecondary;
uniform vec3 uColAccent;
uniform vec3 uColDeep;

#define PI 3.14159265359

mat2 rot(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

float sdBoxFrame(vec3 p, vec3 b, float e) {
  p = abs(p) - b;
  vec3 q = abs(p + e) - e;
  return min(min(
    length(max(vec3(p.x, q.y, q.z), 0.0)) + min(max(p.x, max(q.y, q.z)), 0.0),
    length(max(vec3(q.x, p.y, q.z), 0.0)) + min(max(q.x, max(p.y, q.z)), 0.0)),
    length(max(vec3(q.x, q.y, p.z), 0.0)) + min(max(q.x, max(q.y, p.z)), 0.0));
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

// 3D Procedural optical nebula / environment radiance
vec3 sampleEnvironment(vec3 dir, vec2 uv) {
  float t = uTime * 0.25;
  vec3 d = normalize(dir);

  // Subtle studio light ribbons for specular crispness on refractive glass
  float ribbon1 = smoothstep(0.62, 0.99, dot(d, normalize(vec3(0.65, 0.55, 0.52))));
  float ribbon2 = smoothstep(0.55, 0.98, dot(d, normalize(vec3(-0.75, -0.35, 0.55))));
  float horizon = exp(-abs(d.y * 3.8 + sin(d.x * 2.5 + t) * 0.35));
  float rimArc = smoothstep(0.82, 0.995, abs(sin(atan(d.y, d.x) * 3.0 + t * 1.4) * d.z));

  vec3 env = vec3(0.012, 0.015, 0.025);
  env += uColPrimary * (ribbon1 * 1.85 + horizon * 0.32);
  env += uColAccent * (ribbon2 * 1.65 + rimArc * 0.55);
  env += uColSecondary * pow(max(0.0, dot(d, normalize(vec3(0.2, 0.9, -0.35)))), 8.0) * 1.9;
  env += uColDeep * (0.28 + 0.32 * smoothstep(-0.6, 0.8, -d.y));

  // Couple real Navier-Stokes fluid glow into the refracted environment!
  if (uHasFluid == 1) {
    vec2 fuv = clamp(uv + d.xy * 0.14, 0.0, 1.0);
    vec3 fluid = texture(uDye, fuv).rgb;
    env += fluid * 1.55;
  }
  return env;
}

// Scroll-morphing Signed Distance Field
// Returns vec2(distance, materialId: 0=glass, 1=core filament)
vec2 mapScene(vec3 p) {
  float t = uTime;
  float bass = uAudio.x;
  float energy = uAudio.w;

  // Interactive 3D parallax orientation + smooth rotation
  vec3 q = p;
  float scrollAngle = uScroll * PI * 2.6;
  q.xz *= rot(t * 0.28 + (uMouse.x - 0.5) * 1.35 + scrollAngle * 0.5);
  q.yz *= rot(t * 0.19 - (uMouse.y - 0.5) * 1.15 + sin(scrollAngle) * 0.25);

  // Subtle gravitational compression on pointer hold
  float collapse = uGravity * 0.32;
  q *= 1.0 + collapse * sin(length(q) * 6.0 - t * 6.0) * 0.12;

  // --- SHAPE A: Hero Gyroscopic Prismatic Torus + Faceted Core ---
  vec3 qa = q;
  // Twist outer ring gently
  vec3 qt = qa;
  float twist = 0.85 * sin(t * 0.4) + uGravity * 1.4;
  qt.xy *= rot(qt.z * twist * 0.4);
  float ring1 = sdTorus(qt, vec2(1.02 - collapse * 0.3, 0.21 + bass * 0.05));

  vec3 qt2 = qa;
  qt2.xy *= rot(PI * 0.5 + t * 0.35);
  qt2.xz *= rot(0.65);
  float ring2 = sdTorus(qt2, vec2(0.76 - collapse * 0.2, 0.115));

  float facet = sdOctahedron(qa, 0.62 + bass * 0.08) - 0.06;
  float shapeA = smin(ring1, ring2, 0.26);
  shapeA = smin(shapeA, facet, 0.22);

  // --- SHAPE B: Mid-scroll Quantum Hyper-Lattice ---
  vec3 qb = q;
  qb.xz *= rot(t * 0.35);
  float cage = sdBoxFrame(qb, vec3(0.84), 0.11) - 0.035;
  float innerOct = sdOctahedron(qb, 0.88) - 0.07;
  float shapeB = smin(cage, innerOct, 0.18);

  // --- SHAPE C: Harmonic Liquid Ferrofluid Sphere ---
  vec3 qc = q;
  float r = length(qc);
  float disp = sin(qc.x * 5.2 + t * 2.1) * sin(qc.y * 5.2 - t * 1.7) * sin(qc.z * 5.2 + t * 1.3);
  float disp2 = sin(qc.x * 10.0 - t * 3.0) * cos(qc.y * 9.0 + t * 2.6) * 0.04;
  float shapeC = r - (0.94 + (0.16 + energy * 0.18 + uGravity * 0.16) * disp + disp2);

  // Smooth morph across scroll chapters
  float w1 = smoothstep(0.18, 0.48, uScroll);
  float w2 = smoothstep(0.58, 0.86, uScroll);
  float glassD = mix(shapeA, shapeB, w1);
  glassD = mix(glassD, shapeC, w2);

  // Inner incandescent Neon-10 filament core
  vec3 qCore = q;
  qCore.xy *= rot(-t * 0.9);
  qCore.yz *= rot(t * 0.7);
  float coreSphere = length(qCore) - (0.21 + 0.045 * sin(t * 3.5) + bass * 0.08 + uGravity * 0.12);
  float coreRing = sdTorus(qCore, vec2(0.42, 0.026));
  float coreD = smin(coreSphere, coreRing, 0.12);

  // Return closest surface + material tag
  if (coreD < glassD) {
    return vec2(coreD, 1.0);
  }
  return vec2(glassD, 0.0);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.0018, -0.0018);
  return normalize(
    e.xyy * mapScene(p + e.xyy).x +
    e.yyx * mapScene(p + e.yyx).x +
    e.yxy * mapScene(p + e.yxy).x +
    e.xxx * mapScene(p + e.xxx).x
  );
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
  vec2 uv = vUv;

  // Shockwave optical gravitational lensing distortion
  if (uShockwave > 0.001) {
    float waveR = (1.0 - uShockwave) * 1.35;
    vec2 diff = (uv - uShockOrigin) * aspect;
    float dist = length(diff);
    float ring = exp(-pow((dist - waveR) * 18.0, 2.0)) * uShockwave;
    uv -= normalize(diff + 0.0001) * ring * 0.048;
  }

  // Normalized screen coordinates centered, shifted gently across scroll so hero text & prism balance cleanly
  vec2 p = (uv - 0.5) * 2.0 * aspect;
  float heroOffsetX = mix(0.38, 0.0, smoothstep(0.0, 0.28, uScroll));
  // Keep centered on narrow viewports
  heroOffsetX *= smoothstep(0.85, 1.35, aspect.x);
  vec2 rayP = p - vec2(heroOffsetX, 0.0);

  // Camera
  float camZ = 3.15 - uGravity * 0.35 + abs(uScrollVel) * 0.25;
  vec3 ro = vec3(0.0, 0.0, camZ);
  vec3 rd = normalize(vec3(rayP, -1.78));

  // Background deep optical void + Navier-Stokes live fluid + subtle caustic aurora
  vec3 bg = vec3(0.011, 0.014, 0.024);

  // Subtle volumetric ambient light behind the monolith
  float radialGlow = exp(-dot(rayP, rayP) * 0.85);
  bg += uColDeep * radialGlow * 0.18;
  bg += uColPrimary * exp(-dot(rayP - vec2(0.25, 0.15), rayP - vec2(0.25, 0.15)) * 1.4) * 0.13;
  bg += uColAccent * exp(-dot(rayP + vec2(0.32, 0.18), rayP + vec2(0.32, 0.18)) * 1.5) * 0.11;

  // Fluid dynamics contribution (with velocity-coupled chromatic split!)
  if (uHasFluid == 1) {
    vec2 vel = texture(uVelocity, uv).xy * 0.0018;
    float aberr = 0.003 + min(abs(uScrollVel) * 0.015, 0.022);
    float fR = texture(uDye, uv + vec2(aberr, 0.0) + vel).r;
    float fG = texture(uDye, uv + vel * 0.5).g;
    float fB = texture(uDye, uv - vec2(aberr, 0.0) - vel).b;
    vec3 fluidCol = vec3(fR, fG, fB);
    bg += fluidCol * 0.88;
  } else {
    // High-craft analytical plasma ribbon fallback
    float n1 = sin(p.x * 2.2 + uTime * 0.4 + sin(p.y * 1.9 - uTime * 0.3));
    float n2 = cos(p.y * 2.6 - uTime * 0.35 + cos(p.x * 1.7 + uTime * 0.25));
    bg += uColPrimary * pow(max(0.0, n1 * n2), 3.0) * 0.25;
    bg += uColAccent * pow(max(0.0, -n1 * n2), 3.0) * 0.2;
  }

  // Subtle architectural precision grid in background
  vec2 gridUv = p * 5.0;
  vec2 gridLines = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
  float gridMask = 1.0 - min(min(gridLines.x, gridLines.y), 1.0);
  bg += vec3(0.08, 0.12, 0.2) * gridMask * 0.065;

  // --- RAYMARCHING LOOP WITH BOUNDING-SPHERE EARLY-OUT (3x FPS BOOST) ---
  float t = 0.0;
  float minD = 999.0;
  float matId = -1.0;
  float stepsTaken = 0.0;
  float glowAccum = 0.0;
  bool hit = false;

  // Analytic ray-sphere intersection against bounding sphere R = 1.85
  float bProj = dot(-ro, rd);
  vec3 closestPt = ro + rd * max(0.0, bProj);
  float closestDist = length(closestPt);

  if (closestDist < 1.85) {
    // Jump directly to front of bounding sphere
    float halfChord = sqrt(max(0.0, 1.85 * 1.85 - closestDist * closestDist));
    t = max(0.0, bProj - halfChord);
    float tMax = bProj + halfChord;

    for (int i = 0; i < 48; i++) {
      vec3 pos = ro + rd * t;
      vec2 res = mapScene(pos);
      float d = res.x;
      minD = min(minD, d);
      stepsTaken += 1.0;

      if (res.y > 0.5) {
        glowAccum += 0.018 / (0.04 + abs(d) * 2.6);
      } else {
        glowAccum += 0.004 / (0.09 + abs(d) * 3.8);
      }

      if (d < 0.0028) {
        hit = true;
        matId = res.y;
        break;
      }
      if (t > tMax) break;
      t += d * 0.9;
    }
  } else {
    // Smooth analytical distance proxy for empty-space X-Ray iso-contours
    minD = closestDist - 1.05;
  }

  vec3 col = bg;

  // Volumetric atmospheric aura around the prism
  vec3 haloColor = mix(uColPrimary, uColAccent, 0.5 + 0.5 * sin(uTime * 0.7 + rayP.x));
  col += haloColor * glowAccum * (0.16 + uGravity * 0.14);

  // X-Ray distance field aperture calculation (centered on raw cursor)
  float lensDist = length((vUv - uMouseRaw) * aspect);
  float lensRadius = 0.22;
  float lensMask = uXRay * smoothstep(lensRadius + 0.006, lensRadius - 0.006, lensDist);
  float lensRim = uXRay * exp(-pow((lensDist - lensRadius) * 260.0, 2.0));

  if (hit) {
    vec3 pos = ro + rd * t;
    vec3 N = calcNormal(pos);
    vec3 V = -rd;
    float NdotV = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.2);

    if (matId > 0.5) {
      // Incandescent ionized Neon-10 filament core
      vec3 coreCol = mix(uColPrimary * 3.2, vec3(1.6, 1.4, 1.25), pow(NdotV, 1.4));
      coreCol += uColSecondary * (1.0 - NdotV) * 1.6;
      col = coreCol;
    } else {
      // --- 5-WAVELENGTH PHYSICAL CHROMATIC DISPERSION (SNELL'S LAW) ---
      const float iors[5] = float[](1.36, 1.41, 1.46, 1.52, 1.59);
      const vec3 weights[5] = vec3[](
        vec3(1.0, 0.10, 0.0),
        vec3(0.90, 0.60, 0.0),
        vec3(0.05, 0.95, 0.35),
        vec3(0.0, 0.62, 1.0),
        vec3(0.42, 0.10, 1.0)
      );

      vec3 refractedTotal = vec3(0.0);
      vec3 weightSum = vec3(0.0);

      for (int w = 0; w < 5; w++) {
        vec3 refrDir = refract(rd, N, 1.0 / iors[w]);
        vec3 exitPos = pos + refrDir * 0.55;
        vec3 envSample = sampleEnvironment(refrDir, uv + N.xy * 0.1 * float(w - 2));
        // Deep optical smoked-obsidian absorption with blazing internal neon core caustic
        float coreProximity = exp(-length(exitPos) * 2.25);
        envSample = envSample * 0.52 + mix(uColPrimary, uColSecondary, float(w) * 0.25) * coreProximity * 1.95;

        refractedTotal += envSample * weights[w];
        weightSum += weights[w];
      }
      vec3 dispersed = refractedTotal / weightSum;

      // Specular crispness & studio reflections
      vec3 R = reflect(rd, N);
      vec3 reflCol = sampleEnvironment(R, uv);

      vec3 L1 = normalize(vec3(0.7, 0.85, 0.6));
      vec3 L2 = normalize(vec3(-0.85, -0.3, 0.55));
      float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 110.0);
      float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 54.0);

      // Iridescent thin-film interference sheen along grazing angles
      vec3 thinFilm = 0.5 + 0.5 * cos(6.28318 * (NdotV * 1.65 + vec3(0.0, 0.33, 0.67) + uTime * 0.08));
      // Smoked optical obsidian interior -> razor-sharp iridescent crystal rims
      vec3 glassCol = mix(dispersed * (0.38 + 0.62 * fresnel), reflCol * 0.88, 0.14 + 0.78 * fresnel);
      glassCol += thinFilm * fresnel * 0.72;
      glassCol += vec3(1.4, 1.32, 1.28) * spec1 * 1.55;
      glassCol += uColAccent * spec2 * 1.05;
      glassCol += mix(uColPrimary, uColSecondary, fresnel) * pow(fresnel, 1.6) * 0.95;

      // Fade prism opacity gently in mid-page sections so interactive playgrounds remain legible
      float sectionDim = 1.0 - 0.42 * smoothstep(0.18, 0.35, uScroll) * (1.0 - smoothstep(0.82, 0.96, uScroll));
      col = mix(bg, glassCol, sectionDim);
    }

    // --- LIVE SHADER X-RAY BLUEPRINT MODE INSIDE CURSOR LENS ---
    if (lensMask > 0.001) {
      vec3 Nabs = abs(N);
      vec3 wp = pos * 9.0;
      vec3 fw = abs(fract(wp - 0.5) - 0.5) / max(fwidth(wp), vec3(0.002));
      float wire = 1.0 - min(min(fw.x, fw.y), fw.z);
      float iso = pow(abs(sin(length(pos) * 28.0 - uTime * 3.5)), 14.0);
      float stepHeat = stepsTaken / 48.0;

      vec3 xrayCol = vec3(0.014, 0.028, 0.068);
      xrayCol += uColAccent * wire * 1.25;
      xrayCol += uColPrimary * (iso * 0.95 + fresnel * 1.35 + stepHeat * 0.75);
      xrayCol += Nabs * 0.16;
      col = mix(col, xrayCol, lensMask);
    }
  } else if (lensMask > 0.001) {
    // Sleek CAD engineering blueprint interior in empty space (delicate hairlines + radial SDF iso-rings)
    float contours = pow(abs(sin(minD * 22.0 - uTime * 2.2)), 18.0);
    vec2 g = p * 9.0;
    vec2 dg = max(fwidth(g), vec2(0.002));
    vec2 gridAmt = smoothstep(dg * 1.35, vec2(0.0), abs(fract(g - 0.5) - 0.5));
    float subgrid = max(gridAmt.x, gridAmt.y);
    vec3 xrayBg = vec3(0.012, 0.024, 0.058) + uColAccent * (contours * 0.82 + subgrid * 0.22) + uColPrimary * (stepsTaken / 48.0) * 0.38;
    col = mix(col, xrayBg, lensMask * 0.94);
  }

  // Shockwave luminous optical ring highlight
  if (uShockwave > 0.001) {
    float waveR = (1.0 - uShockwave) * 1.35;
    float dist = length((vUv - uShockOrigin) * aspect);
    float ringGlow = exp(-pow((dist - waveR) * 36.0, 2.0)) * uShockwave;
    col += mix(uColPrimary, uColAccent, 0.5) * ringGlow * 1.8;
  }

  // X-Ray optical aperture glowing bezel ring
  if (lensRim > 0.001) {
    col += mix(uColAccent, vec3(1.0), 0.4) * lensRim * 1.4;
  }

  // Subtle vignette & ACES tone mapping + anti-banding optical film grain
  float vig = 1.0 - dot((vUv - 0.5) * 1.25, (vUv - 0.5) * 1.25) * 0.42;
  col *= vig;
  col = acesToneMap(col);
  col = pow(col, vec3(1.0 / 2.2));

  float grain = (hash21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.018;
  col += grain;

  fragColor = vec4(col, 1.0);
}
`;

interface FBO {
  texture: WebGLTexture;
  fbo: WebGLFramebuffer;
  width: number;
  height: number;
}

interface DoubleFBO {
  read: FBO;
  write: FBO;
  width: number;
  height: number;
  swap(): void;
}

export class FluidPrismEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private vao: WebGLVertexArrayObject | null = null;

  private programs: Record<string, { prog: WebGLProgram; uniforms: Record<string, WebGLUniformLocation | null> }> = {};

  private hasFluid = false;
  private simRes = 128;
  private dyeRes = 256;
  private velocity: DoubleFBO | null = null;
  private dye: DoubleFBO | null = null;
  private divergence: FBO | null = null;
  private curl: FBO | null = null;
  private pressure: DoubleFBO | null = null;

  private simTime = 0;
  private smoothMouse = { x: 0.5, y: 0.5 };
  private smoothXRay = 0;
  private lastPointer = { nx: 0.5, ny: 0.5, init: false };
  private currentColors = {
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
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      console.warn('[NEON] WebGL2 unavailable; falling back to CSS atmosphere.');
      return;
    }
    this.gl = gl;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    // Compile all programs
    this.programs.splat = this.createProgram(BASE_VERT, SPLAT_FRAG);
    this.programs.curl = this.createProgram(BASE_VERT, CURL_FRAG);
    this.programs.vorticity = this.createProgram(BASE_VERT, VORTICITY_FRAG);
    this.programs.divergence = this.createProgram(BASE_VERT, DIVERGENCE_FRAG);
    this.programs.pressure = this.createProgram(BASE_VERT, PRESSURE_FRAG);
    this.programs.gradSub = this.createProgram(BASE_VERT, GRADIENT_SUBTRACT_FRAG);
    this.programs.advect = this.createProgram(BASE_VERT, ADVECT_FRAG);
    this.programs.clear = this.createProgram(BASE_VERT, CLEAR_FRAG);
    this.programs.display = this.createProgram(BASE_VERT, DISPLAY_FRAG);

    // Check half-float FBO support for Navier-Stokes fluid solver
    const extColorFloat = gl.getExtension('EXT_color_buffer_float');
    const extHalfFloat = gl.getExtension('EXT_color_buffer_half_float');
    const linearFloat = gl.getExtension('OES_texture_float_linear');
    const linearHalf = gl.getExtension('OES_texture_half_float_linear');

    if (extColorFloat || extHalfFloat) {
      const filter = linearHalf || linearFloat ? gl.LINEAR : gl.NEAREST;
      const ok = this.initFluidFBOs(filter);
      this.hasFluid = ok;
    }

    this.resize();
    // Seed initial luminous neon gas swirls
    if (this.hasFluid) {
      this.seedInitialSwirls();
    }
  }

  private compileShader(type: number, source: string): WebGLShader {
    const gl = this.gl!;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      console.error('[NEON Shader Error]', log, source.slice(0, 200));
    }
    return shader;
  }

  private createProgram(vsSrc: string, fsSrc: string) {
    const gl = this.gl!;
    const vs = this.compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[NEON Program Link Error]', gl.getProgramInfoLog(prog));
    }
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(prog, i);
      if (info) uniforms[info.name] = gl.getUniformLocation(prog, info.name);
    }
    return { prog, uniforms };
  }

  private createFBO(w: number, h: number, internalFormat: number, format: number, type: number, filter: number): FBO | null {
    const gl = this.gl!;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      return null;
    }
    return { texture, fbo, width: w, height: h };
  }

  private createDoubleFBO(w: number, h: number, internalFormat: number, format: number, type: number, filter: number): DoubleFBO | null {
    const a = this.createFBO(w, h, internalFormat, format, type, filter);
    const b = this.createFBO(w, h, internalFormat, format, type, filter);
    if (!a || !b) return null;
    return {
      read: a,
      write: b,
      width: w,
      height: h,
      swap() {
        const tmp = this.read;
        this.read = this.write;
        this.write = tmp;
      },
    };
  }

  private initFluidFBOs(filter: number): boolean {
    const gl = this.gl!;
    const aspect = Math.max(0.5, window.innerWidth / Math.max(1, window.innerHeight));
    const simW = Math.round(this.simRes * Math.min(aspect, 1.8));
    const simH = this.simRes;
    const dyeW = Math.round(this.dyeRes * Math.min(aspect, 1.8));
    const dyeH = this.dyeRes;

    this.velocity = this.createDoubleFBO(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, filter);
    this.dye = this.createDoubleFBO(dyeW, dyeH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, filter);
    this.divergence = this.createFBO(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST);
    this.curl = this.createFBO(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST);
    this.pressure = this.createDoubleFBO(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST);

    return !!(this.velocity && this.dye && this.divergence && this.curl && this.pressure);
  }

  private seedInitialSwirls(): void {
    const s = getSpectrum();
    const seeds = [
      { x: 0.65, y: 0.55, dx: -18, dy: 14, col: s.primaryRGB },
      { x: 0.35, y: 0.45, dx: 16, dy: -12, col: s.accentRGB },
      { x: 0.58, y: 0.32, dx: 12, dy: 18, col: s.secondaryRGB },
    ];
    for (const p of seeds) {
      this.splat(p.x, p.y, p.dx * 16, p.dy * 16, [p.col[0] * 0.5, p.col[1] * 0.5, p.col[2] * 0.5], 0.008);
    }
  }

  public splat(
    x: number,
    y: number,
    dx: number,
    dy: number,
    color: [number, number, number],
    radius = 0.0028
  ): void {
    if (!this.gl || !this.hasFluid || !this.velocity || !this.dye) return;
    const gl = this.gl;
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const { prog, uniforms } = this.programs.splat;

    gl.useProgram(prog);
    gl.uniform1f(uniforms.uAspect, aspect);
    gl.uniform2f(uniforms.uPoint, x, y);

    // Velocity splat
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
    gl.uniform1i(uniforms.uTarget, 0);
    gl.uniform3f(uniforms.uValue, dx, dy, 0.0);
    gl.uniform1f(uniforms.uRadius, radius);
    this.blit(this.velocity.write);
    this.velocity.swap();

    // Dye splat
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.dye.read.texture);
    gl.uniform1i(uniforms.uTarget, 0);
    gl.uniform3f(uniforms.uValue, color[0], color[1], color[2]);
    gl.uniform1f(uniforms.uRadius, radius * 1.45);
    this.blit(this.dye.write);
    this.dye.swap();
  }

  public burstSupernova(nx: number, ny: number): void {
    if (!this.hasFluid) return;
    const s = getSpectrum();
    const yUp = 1.0 - ny;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const col = i % 3 === 0 ? s.primaryRGB : i % 3 === 1 ? s.accentRGB : s.secondaryRGB;
      this.splat(
        nx + Math.cos(a) * 0.025,
        yUp + Math.sin(a) * 0.025,
        Math.cos(a) * 260,
        Math.sin(a) * 260,
        [col[0] * 0.9, col[1] * 0.9, col[2] * 0.9],
        0.0038
      );
    }
  }

  private blit(target: FBO | null): void {
    const gl = this.gl!;
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.width, target.height);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  public resize(): void {
    if (!this.gl) return;
    // Cap full-screen raymarching canvas at ~1600px width for effortless locked 60-120fps
    const scale = Math.min(window.devicePixelRatio || 1, 1.0);
    const maxW = 1600;
    const rawW = Math.floor(window.innerWidth * scale);
    const rawH = Math.floor(window.innerHeight * scale);
    const factor = rawW > maxW ? maxW / rawW : 1.0;
    const w = Math.max(1, Math.floor(rawW * factor));
    const h = Math.max(1, Math.floor(rawH * factor));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private stepFluid(dt: number): void {
    if (!this.gl || !this.hasFluid || !this.velocity || !this.dye || !this.curl || !this.divergence || !this.pressure) return;
    const gl = this.gl;
    const simTexelX = 1.0 / this.velocity.width;
    const simTexelY = 1.0 / this.velocity.height;
    const dyeTexelX = 1.0 / this.dye.width;
    const dyeTexelY = 1.0 / this.dye.height;

    // 1. Curl
    {
      const { prog, uniforms } = this.programs.curl;
      gl.useProgram(prog);
      gl.uniform2f(uniforms.uTexelSize, simTexelX, simTexelY);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uVelocity, 0);
      this.blit(this.curl);
    }

    // 2. Vorticity confinement
    {
      const { prog, uniforms } = this.programs.vorticity;
      gl.useProgram(prog);
      gl.uniform2f(uniforms.uTexelSize, simTexelX, simTexelY);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uVelocity, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.curl.texture);
      gl.uniform1i(uniforms.uCurl, 1);
      gl.uniform1f(uniforms.uCurlStrength, 24.0);
      gl.uniform1f(uniforms.uDt, dt);
      this.blit(this.velocity.write);
      this.velocity.swap();
    }

    // 3. Divergence
    {
      const { prog, uniforms } = this.programs.divergence;
      gl.useProgram(prog);
      gl.uniform2f(uniforms.uTexelSize, simTexelX, simTexelY);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uVelocity, 0);
      this.blit(this.divergence);
    }

    // 4. Clear pressure slightly
    {
      const { prog, uniforms } = this.programs.clear;
      gl.useProgram(prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.pressure.read.texture);
      gl.uniform1i(uniforms.uTexture, 0);
      gl.uniform1f(uniforms.uValue, 0.8);
      this.blit(this.pressure.write);
      this.pressure.swap();
    }

    // 5. Pressure Jacobi iterations
    {
      const { prog, uniforms } = this.programs.pressure;
      gl.useProgram(prog);
      gl.uniform2f(uniforms.uTexelSize, simTexelX, simTexelY);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.divergence.texture);
      gl.uniform1i(uniforms.uDivergence, 1);
      for (let i = 0; i < 8; i++) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.pressure.read.texture);
        gl.uniform1i(uniforms.uPressure, 0);
        this.blit(this.pressure.write);
        this.pressure.swap();
      }
    }

    // 6. Gradient subtract (projection)
    {
      const { prog, uniforms } = this.programs.gradSub;
      gl.useProgram(prog);
      gl.uniform2f(uniforms.uTexelSize, simTexelX, simTexelY);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.pressure.read.texture);
      gl.uniform1i(uniforms.uPressure, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uVelocity, 1);
      this.blit(this.velocity.write);
      this.velocity.swap();
    }

    // 7. Advect velocity
    {
      const { prog, uniforms } = this.programs.advect;
      gl.useProgram(prog);
      gl.uniform2f(uniforms.uTexelSize, simTexelX, simTexelY);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uVelocity, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uSource, 1);
      gl.uniform1f(uniforms.uDt, dt);
      gl.uniform1f(uniforms.uDissipation, 0.55);
      this.blit(this.velocity.write);
      this.velocity.swap();
    }

    // 8. Advect dye
    {
      const { prog, uniforms } = this.programs.advect;
      gl.useProgram(prog);
      gl.uniform2f(uniforms.uTexelSize, dyeTexelX, dyeTexelY);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uVelocity, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.dye.read.texture);
      gl.uniform1i(uniforms.uSource, 1);
      gl.uniform1f(uniforms.uDt, dt);
      gl.uniform1f(uniforms.uDissipation, 0.92);
      this.blit(this.dye.write);
      this.dye.swap();
    }
  }

  public render(rawDt: number): void {
    if (!this.gl) return;
    const gl = this.gl;
    const dt = Math.min(rawDt, 0.033) * appState.timeScale;
    this.simTime += dt;

    // Smooth spectrum color interpolation
    const targetSpec = getSpectrum();
    const lerpRate = Math.min(1, rawDt * 4.5);
    for (let i = 0; i < 3; i++) {
      this.currentColors.primary[i] += (targetSpec.primaryRGB[i] - this.currentColors.primary[i]) * lerpRate;
      this.currentColors.secondary[i] += (targetSpec.secondaryRGB[i] - this.currentColors.secondary[i]) * lerpRate;
      this.currentColors.accent[i] += (targetSpec.accentRGB[i] - this.currentColors.accent[i]) * lerpRate;
      this.currentColors.deep[i] += (targetSpec.deepRGB[i] - this.currentColors.deep[i]) * lerpRate;
    }

    // Smooth mouse & X-Ray lens state
    const rawNx = appState.pointer.nx;
    const rawNy = 1.0 - appState.pointer.ny;
    this.smoothMouse.x += (rawNx - this.smoothMouse.x) * Math.min(1, rawDt * 6.5);
    this.smoothMouse.y += (rawNy - this.smoothMouse.y) * Math.min(1, rawDt * 6.5);
    const xrayTarget = isXRayOn() ? 1.0 : 0.0;
    this.smoothXRay += (xrayTarget - this.smoothXRay) * Math.min(1, rawDt * 11.0);

    // Inject interactive fluid splat on cursor movement
    if (this.hasFluid) {
      if (!this.lastPointer.init) {
        this.lastPointer = { nx: rawNx, ny: rawNy, init: true };
      } else {
        const dx = rawNx - this.lastPointer.nx;
        const dy = rawNy - this.lastPointer.ny;
        const speed = Math.hypot(dx, dy);
        if (speed > 0.0012) {
          const cycle = 0.5 + 0.5 * Math.sin(this.simTime * 1.8);
          const col: [number, number, number] = [
            this.currentColors.primary[0] * (1 - cycle) + this.currentColors.accent[0] * cycle,
            this.currentColors.primary[1] * (1 - cycle) + this.currentColors.accent[1] * cycle,
            this.currentColors.primary[2] * (1 - cycle) + this.currentColors.accent[2] * cycle,
          ];
          this.splat(
            rawNx,
            rawNy,
            dx * 4200,
            dy * 4200,
            [col[0] * 0.42, col[1] * 0.42, col[2] * 0.42],
            0.0022
          );
        }
        this.lastPointer.nx = rawNx;
        this.lastPointer.ny = rawNy;
      }

      // Gentle ambient orbital plasma emitter so canvas stays alive even when idle
      const orbitA = this.simTime * 0.72;
      const ex = 0.5 + Math.cos(orbitA) * 0.24;
      const ey = 0.5 + Math.sin(orbitA * 1.3) * 0.2;
      const colChoice = Math.sin(this.simTime * 0.5) > 0 ? this.currentColors.primary : this.currentColors.accent;
      this.splat(
        ex,
        ey,
        -Math.sin(orbitA) * 32,
        Math.cos(orbitA * 1.3) * 32,
        [colChoice[0] * 0.055, colChoice[1] * 0.055, colChoice[2] * 0.055],
        0.0045
      );

      this.stepFluid(Math.max(dt, 0.004));
    }

    // Final composite pass
    gl.bindVertexArray(this.vao);
    const { prog, uniforms } = this.programs.display;
    gl.useProgram(prog);

    if (this.hasFluid && this.dye && this.velocity) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.dye.read.texture);
      gl.uniform1i(uniforms.uDye, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.velocity.read.texture);
      gl.uniform1i(uniforms.uVelocity, 1);
      gl.uniform1i(uniforms.uHasFluid, 1);
    } else {
      gl.uniform1i(uniforms.uHasFluid, 0);
    }

    gl.uniform2f(uniforms.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform1f(uniforms.uTime, this.simTime);
    gl.uniform2f(uniforms.uMouse, this.smoothMouse.x, this.smoothMouse.y);
    gl.uniform2f(uniforms.uMouseRaw, rawNx, rawNy);
    gl.uniform1f(uniforms.uScroll, appState.scroll.progress);
    gl.uniform1f(uniforms.uScrollVel, appState.scroll.smoothVelocity);
    gl.uniform1f(uniforms.uGravity, appState.gravityHold);
    gl.uniform1f(uniforms.uShockwave, appState.shockwave);
    gl.uniform2f(uniforms.uShockOrigin, appState.shockwaveOrigin[0], 1.0 - appState.shockwaveOrigin[1]);
    gl.uniform1f(uniforms.uXRay, this.smoothXRay);
    gl.uniform4f(
      uniforms.uAudio,
      appState.audio.bass,
      appState.audio.mid,
      appState.audio.treble,
      appState.audio.energy
    );

    gl.uniform3fv(uniforms.uColPrimary, this.currentColors.primary);
    gl.uniform3fv(uniforms.uColSecondary, this.currentColors.secondary);
    gl.uniform3fv(uniforms.uColAccent, this.currentColors.accent);
    gl.uniform3fv(uniforms.uColDeep, this.currentColors.deep);

    this.blit(null);
  }
}
