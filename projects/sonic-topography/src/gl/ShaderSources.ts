export const BACKDROP_VERT = `#version 300 es
precision highp float;

out vec2 vUv;

void main() {
  float x = float((gl_VertexID & 1) << 2) - 1.0;
  float y = float((gl_VertexID & 2) << 1) - 1.0;
  vUv = vec2(x * 0.5 + 0.5, y * 0.5 + 0.5);
  gl_Position = vec4(x, y, 0.9999, 1.0);
}
`;

export const BACKDROP_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform vec2 uResolution;
uniform vec4 uEpochWeights;
uniform vec4 uAudioBands;
uniform vec3 uSilkBands;
uniform vec3 uChamberTint;
uniform float uAct5Dim;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec2 aspectUv = (vUv - 0.5) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  float rad = length(aspectUv);

  // Epoch I: High-Key Warm Xuan Paper + Delicate Cotton Fibers
  vec3 inkBg = vec3(0.953, 0.937, 0.902);
  float fiber = noise2(vUv * uResolution * 0.20) * 0.5 + noise2(vUv * uResolution * 0.05) * 0.5;
  float streak = noise2(vec2(vUv.x * 150.0, vUv.y * 12.0));
  inkBg -= (fiber - 0.5) * 0.022 + (streak - 0.5) * 0.011;
  inkBg *= 1.0 - smoothstep(0.42, 1.25, rad) * 0.038;

  vec2 gridPx = vUv * uResolution;
  vec2 gMod = abs(fract(gridPx / 112.0 - 0.5) - 0.5) * 112.0;
  float gridLine = 1.0 - smoothstep(0.0, 1.15, min(gMod.x, gMod.y));
  inkBg = mix(inkBg, vec3(0.76, 0.73, 0.67), gridLine * 0.11);

  // Epoch II: Cool Silver Architectural Studio (Liquid Mercury Stage)
  vec3 mercTop = vec3(0.875, 0.902, 0.938);
  vec3 mercBot = vec3(0.808, 0.844, 0.896);
  vec3 mercBg = mix(mercBot, mercTop, smoothstep(0.0, 1.0, vUv.y));
  mercBg += vec3(0.045, 0.055, 0.072) * exp(-rad * rad * 1.9);
  mercBg = mix(mercBg, vec3(0.70, 0.76, 0.84), gridLine * 0.16);

  // Epoch III: Warm Deep Charcoal Silk Studio
  vec3 silkCenter = vec3(0.128, 0.108, 0.126);
  vec3 silkEdge = vec3(0.076, 0.068, 0.082);
  vec3 silkBg = mix(silkEdge, silkCenter, smoothstep(0.05, 0.95, 1.0 - rad));
  vec3 silkGlow = uSilkBands.x * vec3(0.11, 0.065, 0.032)
                + uSilkBands.y * vec3(0.10, 0.080, 0.048)
                + uSilkBands.z * vec3(0.09, 0.095, 0.115);
  silkBg += silkGlow * exp(-rad * rad * 2.8) * (0.55 + uAudioBands.y * 0.55);

  // Epoch IV: Deep Cosmic Aurora Chamber
  vec3 aurBg = mix(vec3(0.024, 0.034, 0.068), vec3(0.044, 0.064, 0.125), vUv.y);
  vec2 starCell = floor(vUv * vec2(240.0, 150.0));
  vec2 starSub = fract(vUv * vec2(240.0, 150.0)) - 0.5;
  float starRand = hash21(starCell);
  if (starRand > 0.987) {
    float twinkle = 0.55 + 0.45 * sin(uTime * (1.6 + starRand * 3.8) + starRand * 45.0);
    float d = length(starSub);
    aurBg += vec3(0.76, 0.89, 1.0) * smoothstep(0.26, 0.0, d) * twinkle * 0.68;
  }
  float curtain = sin(vUv.x * 5.0 + uTime * 0.16 + noise2(vUv * 3.8 + uTime * 0.05) * 2.6);
  float curtainMask = smoothstep(0.28, 0.92, vUv.y) * smoothstep(-0.2, 0.9, curtain);
  aurBg += mix(uChamberTint * 0.48, vec3(0.24, 0.20, 0.54), vUv.x)
    * curtainMask * (0.22 + uAudioBands.z * 0.30);

  vec3 col = inkBg * uEpochWeights.x
           + mercBg * uEpochWeights.y
           + silkBg * uEpochWeights.z
           + aurBg * uEpochWeights.w;

  // Act 05: Settle gently into industrial graphite precision slate (#111318)
  vec3 graphiteBg = mix(vec3(0.062, 0.070, 0.088), vec3(0.078, 0.086, 0.108), smoothstep(0.0, 1.0, vUv.y));
  col = mix(col, graphiteBg, clamp(uAct5Dim, 0.0, 1.0));

  fragColor = vec4(col, 1.0);
}
`;

export const TERRAIN_SHARED_GLSL = `
const float TERRAIN_HALF = 5.2;
const float TERRAIN_SIZE = 10.4;

float hash2(vec2 p) {
  float n = sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123;
  return fract(n);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash2(i);
  float b = hash2(i + vec2(1.0, 0.0));
  float c = hash2(i + vec2(0.0, 1.0));
  float d = hash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    sum += amp * (valueNoise(p) * 2.0 - 1.0);
    p = vec2(p.x * 1.62 - p.y * 1.21 + 3.1, p.x * 1.21 + p.y * 1.62 + 1.7);
    amp *= 0.48;
  }
  return sum;
}

float ridgedFbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.56;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(valueNoise(p) * 2.0 - 1.0);
    sum += amp * n * n;
    p = vec2(p.x * 1.74 - p.y * 1.12 + 5.2, p.x * 1.12 + p.y * 1.74 + 2.4);
    amp *= 0.46;
  }
  return sum;
}

float terrainMask(vec2 wxz) {
  float edgeBox = max(abs(wxz.x), abs(wxz.y)) / TERRAIN_HALF;
  float edgeRad = length(wxz) / (TERRAIN_HALF * 1.18);
  float edgeMetric = mix(edgeBox, edgeRad, 0.35);
  return 1.0 - smoothstep(0.72, 0.99, edgeMetric);
}

float evaluateBaseTerrain(vec2 wxz, vec4 ew) {
  float wx = wxz.x;
  float wz = wxz.y;

  float dx1 = wx + 1.45;
  float dz1 = wz + 1.55;
  float mainPeak = 1.18 * exp(-(dx1 * dx1 * 0.24 + dz1 * dz1 * 0.34));

  float ridgeCurve = wz + 0.55 - 0.32 * sin(wx * 0.65);
  float dx2 = wx - 1.85;
  float eastRidge = 0.78 * exp(-(dx2 * dx2 * 0.16 + ridgeCurve * ridgeCurve * 0.55));

  float dx3 = wx - 2.25;
  float dz3 = wz - 2.1;
  float southEastFoothill = 0.54 * exp(-(dx3 * dx3 * 0.38 + dz3 * dz3 * 0.42));

  float dx4 = wx + 2.45;
  float dz4 = wz - 1.75;
  float southWestFoothill = 0.46 * exp(-(dx4 * dx4 * 0.35 + dz4 * dz4 * 0.38));

  float dvx = wx - 0.05;
  float dvz = wz - 0.65;
  float valleyDip = -0.28 * exp(-(dvx * dvx * 0.32 + dvz * dvz * 0.35));

  float macro = mainPeak + eastRidge + southEastFoothill + southWestFoothill + valleyDip;
  float detailRidge = ridgedFbm(vec2(wx * 0.46 + 1.7, wz * 0.46 - 0.9));
  float detailSmooth = fbm(vec2(wx * 0.42 - 0.5, wz * 0.42 + 1.2));

  float hInk = macro * 1.02 + detailRidge * 0.55 + detailSmooth * 0.14 - 0.24;
  float hMercury = macro * 0.56 + detailSmooth * 0.20 + 0.10 * sin(wx * 0.6) * cos(wz * 0.6) - 0.06;
  float hSilk = macro * 0.74 + detailSmooth * 0.26 + 0.08 * sin(wx * 1.1 + wz * 0.7) - 0.10;
  float hAurora = macro * 1.16 + detailRidge * 0.70 + abs(detailSmooth) * 0.18 - 0.28;

  float h = hInk * ew.x + hMercury * ew.y + hSilk * ew.z + hAurora * ew.w;
  return clamp(h * terrainMask(wxz), -1.6, 2.8);
}

vec2 sampleSimBilinear(sampler2D simTex, vec2 uv, float gridSize) {
  vec2 texCoord = clamp(uv, 0.0, 1.0) * (gridSize - 1.0);
  ivec2 i0 = ivec2(floor(texCoord));
  ivec2 i1 = min(i0 + ivec2(1), ivec2(int(gridSize) - 1));
  vec2 f = fract(texCoord);
  vec2 s00 = texelFetch(simTex, i0, 0).rg;
  vec2 s10 = texelFetch(simTex, ivec2(i1.x, i0.y), 0).rg;
  vec2 s01 = texelFetch(simTex, ivec2(i0.x, i1.y), 0).rg;
  vec2 s11 = texelFetch(simTex, i1, 0).rg;
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}

float audioTremor(vec2 wxz, float timeSec, vec4 audioBands) {
  float mask = terrainMask(wxz);
  float bassLift = audioBands.x * 0.11 * exp(-dot(wxz, wxz) * 0.08);
  float midHarmonic = audioBands.y * 0.042 * sin(wxz.x * 2.1 + timeSec * 3.4) * cos(wxz.y * 1.9 - timeSec * 2.6);
  float airMicro = audioBands.w * 0.018 * sin(length(wxz) * 5.6 - timeSec * 6.5);
  return (bassLift + midHarmonic + airMicro) * mask;
}
`;

export const TERRAIN_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aGridUv;

uniform mat4 uViewProj;
uniform sampler2D uSimTex;
uniform float uSimGridSize;
uniform float uTime;
uniform vec4 uEpochWeights;
uniform vec4 uAudioBands;

out vec2 vWorldXZ;
out vec2 vUv;
out float vElevation;
out float vWave;
out float vEnergy;
out float vMask;

${TERRAIN_SHARED_GLSL}

void main() {
  vUv = aGridUv;
  vec2 wxz = (aGridUv - 0.5) * TERRAIN_SIZE;
  vWorldXZ = wxz;
  vMask = terrainMask(wxz);

  float baseH = evaluateBaseTerrain(wxz, uEpochWeights);
  vec2 sim = sampleSimBilinear(uSimTex, aGridUv, uSimGridSize);
  float tremor = audioTremor(wxz, uTime, uAudioBands);
  float totalY = baseH + sim.x * (0.28 + 0.72 * vMask) + tremor;

  vElevation = totalY;
  vWave = sim.x;
  vEnergy = sim.y;

  gl_Position = uViewProj * vec4(wxz.x, totalY, wxz.y, 1.0);
}
`;

export const TERRAIN_FRAG = `#version 300 es
precision highp float;

in vec2 vWorldXZ;
in vec2 vUv;
in float vElevation;
in float vWave;
in float vEnergy;
in float vMask;

out vec4 fragColor;

uniform sampler2D uSimTex;
uniform float uSimGridSize;
uniform float uTime;
uniform float uContourDensity;
uniform vec3 uCameraPos;
uniform vec4 uEpochWeights;
uniform vec4 uAudioBands;
uniform vec4 uCursorInfo; // xy = worldXZ, z = active(0..1), w = charge(0..1)
uniform float uRoomTurbulence;
uniform vec3 uSilkBands;
uniform vec3 uChamberTint;
uniform float uAct5Dim;

${TERRAIN_SHARED_GLSL}

float sampleTotalY(vec2 wxz) {
  vec2 uv = wxz / TERRAIN_SIZE + 0.5;
  float mask = terrainMask(wxz);
  float baseH = evaluateBaseTerrain(wxz, uEpochWeights);
  vec2 sim = sampleSimBilinear(uSimTex, uv, uSimGridSize);
  float tremor = audioTremor(wxz, uTime, uAudioBands);
  return baseH + sim.x * (0.28 + 0.72 * mask) + tremor;
}

vec3 computeAnalyticalNormal(vec2 wxz) {
  float eps = 0.032;
  float hL = sampleTotalY(wxz - vec2(eps, 0.0));
  float hR = sampleTotalY(wxz + vec2(eps, 0.0));
  float hD = sampleTotalY(wxz - vec2(0.0, eps));
  float hU = sampleTotalY(wxz + vec2(0.0, eps));
  return normalize(vec3(hL - hR, 2.0 * eps, hD - hU));
}

// High-contrast studio HDR environment map for Liquid Mercury on Cool Silver Stage
vec3 sampleMercuryEnv(vec3 R) {
  float y = R.y;
  vec3 deepGunmetal = vec3(0.085, 0.105, 0.140);
  vec3 coolHorizon = vec3(0.56, 0.64, 0.75);
  vec3 silverZenith = vec3(0.92, 0.95, 0.99);

  vec3 env = mix(deepGunmetal, coolHorizon, smoothstep(-0.24, 0.08, y));
  env = mix(env, silverZenith, smoothstep(0.10, 0.72, y));

  // Crisp studio softbox light ribbons & architectural dark flags for molten mercury depth
  float ribbon1 = smoothstep(0.84, 0.985, dot(R, normalize(vec3(0.55, 0.72, -0.42))));
  float ribbon2 = smoothstep(0.88, 0.992, dot(R, normalize(vec3(-0.68, 0.48, 0.54))));
  float darkFlag = smoothstep(0.55, 0.92, dot(R, normalize(vec3(0.28, -0.35, 0.88))));
  float azim = (abs(R.x) + abs(R.z) > 1e-4) ? atan(R.z, R.x) : 0.0;
  float horizonArc = exp(-abs(R.y - 0.05) * 16.0) * (0.5 + 0.5 * sin(azim * 3.0));

  env = mix(env, vec3(0.06, 0.08, 0.11), darkFlag * 0.62);
  env += vec3(1.12, 1.16, 1.24) * ribbon1 * 0.88;
  env += vec3(0.65, 0.82, 1.05) * ribbon2 * 0.58;
  env += vec3(0.45, 0.58, 0.76) * horizonArc * 0.42;
  return env;
}

float contourLine(float val, float density, float thicknessPx) {
  float scaled = val * density;
  float fw = max(fwidth(scaled), 0.0002);
  float dist = abs(fract(scaled - 0.5) - 0.5) / fw;
  return 1.0 - smoothstep(0.0, thicknessPx, dist);
}

void main() {
  vec3 N = computeAnalyticalNormal(vWorldXZ);
  vec3 worldPos = vec3(vWorldXZ.x, vElevation, vWorldXZ.y);
  vec3 V = normalize(uCameraPos - worldPos);
  vec3 L = normalize(vec3(-0.52, 0.74, 0.42));
  vec3 H = normalize(L + V);

  float NdotV = clamp(dot(N, V), 0.0, 1.0);
  float NdotL = clamp(dot(N, L), 0.0, 1.0);
  float fresnel = pow(max(1.0 - NdotV, 1e-4), 3.6);
  float slope = 1.0 - max(N.y, 0.0);

  // Precision derivative topographic contour lines
  float minorContour = contourLine(vElevation, uContourDensity, 1.12);
  float majorContour = contourLine(vElevation, uContourDensity * 0.2, 1.65);
  float waveEcho = contourLine(vWave * 1.4, uContourDensity * 0.45, 1.22) * smoothstep(0.05, 0.42, vEnergy);

  float gridX = contourLine(vWorldXZ.x, 0.85, 0.8);
  float gridZ = contourLine(vWorldXZ.y, 0.85, 0.8);
  float coordHairline = max(gridX, gridZ) * 0.16;

  float cursorDist = length(vWorldXZ - uCursorInfo.xy);
  float cursorRing = exp(-abs(cursorDist - mix(0.28, 0.62, uCursorInfo.w)) * 18.0) * uCursorInfo.z;
  float cursorGlow = exp(-cursorDist * cursorDist * 3.8) * uCursorInfo.z * (0.28 + uCursorInfo.w * 0.75);

  vec3 finalColor = vec3(0.0);
  float finalAlpha = 1.0;

  // ------------------------------------------------------------------
  // EPOCH I: INK CONTOUR (宣纸墨韵 · 极细高留白)
  // ------------------------------------------------------------------
  if (uEpochWeights.x > 0.002) {
    vec3 xuanPaper = vec3(0.953, 0.937, 0.902);
    float inkShade = pow(max(1.0 - NdotL, 1e-4), 1.55) * 0.30 + slope * 0.19;
    float hatch = 0.5 + 0.5 * sin((vWorldXZ.x + vWorldXZ.y) * 52.0 + valueNoise(vWorldXZ * 16.0) * 3.0);
    inkShade += hatch * smoothstep(0.24, 0.66, slope) * 0.07;

    vec3 col = mix(xuanPaper, vec3(0.80, 0.77, 0.72), clamp(inkShade, 0.0, 0.68));
    vec3 inkBlack = vec3(0.145, 0.135, 0.122);
    col = mix(col, inkBlack, minorContour * 0.44);
    col = mix(col, inkBlack * 0.72, majorContour * 0.78);
    col = mix(col, vec3(0.52, 0.49, 0.44), coordHairline * 0.28);

    vec3 vermilion = vec3(0.785, 0.243, 0.169);
    float energyAccent = smoothstep(0.22, 1.05, vEnergy) * 0.48 + cursorGlow * 0.60 + cursorRing * 0.80;
    col = mix(col, vermilion, clamp(waveEcho * 0.6 + energyAccent * 0.38, 0.0, 0.85));

    float mist = (1.0 - vMask) * 0.88 + smoothstep(0.6, -1.1, vElevation) * 0.16;
    col = mix(col, xuanPaper, clamp(mist, 0.0, 0.94));

    finalColor += col * uEpochWeights.x;
  }

  // ------------------------------------------------------------------
  // EPOCH II: LIQUID MERCURY (冷银镜面液态水银)
  // ------------------------------------------------------------------
  if (uEpochWeights.y > 0.002) {
    vec3 R = reflect(-V, N);
    vec3 envCol = sampleMercuryEnv(R);
    float F = mix(0.62, 0.98, pow(max(1.0 - NdotV, 1e-4), 3.8));
    float spec = pow(max(dot(N, H), 1e-4), 112.0);

    vec3 mercBase = mix(vec3(0.16, 0.20, 0.27), envCol, F);
    vec3 prism = vec3(
      0.5 + 0.5 * sin(fresnel * 9.0 + vWave * 5.0),
      0.5 + 0.5 * sin(fresnel * 9.0 + vWave * 5.0 + 2.1),
      0.5 + 0.5 * sin(fresnel * 9.0 + vWave * 5.0 + 4.2)
    );
    mercBase += prism * fresnel * (0.04 + 0.16 * uRoomTurbulence) + vec3(0.96, 0.98, 1.0) * spec * 0.85;

    // Standing wave stress tint (coral-amber stress on uncalibrated chaotic crests vs clean cobalt when calibrated)
    vec3 cleanContourCol = mix(vec3(0.24, 0.42, 0.68), vec3(0.10, 0.18, 0.32), majorContour);
    vec3 stressContourCol = mix(vec3(0.82, 0.32, 0.24), vec3(0.12, 0.16, 0.24), majorContour);
    vec3 lineMerc = mix(cleanContourCol, stressContourCol, clamp(uRoomTurbulence * smoothstep(0.12, 0.65, vEnergy), 0.0, 1.0));

    float mercLineMix = clamp(minorContour * 0.28 + majorContour * 0.48 + waveEcho * (0.35 + 0.30 * uRoomTurbulence), 0.0, 0.86);
    mercBase = mix(mercBase, lineMerc, mercLineMix);
    mercBase += vec3(0.18, 0.44, 0.92) * (cursorGlow * 0.35 + cursorRing * 0.72);

    vec3 studioSilver = vec3(0.842, 0.875, 0.918);
    mercBase = mix(studioSilver, mercBase, smoothstep(0.05, 0.88, vMask));

    finalColor += mercBase * uEpochWeights.y;
  }

  // ------------------------------------------------------------------
  // EPOCH III: SILK MEMBRANE (温润深炭 42μm 丝绸共振膜)
  // ------------------------------------------------------------------
  if (uEpochWeights.z > 0.002) {
    float weaveFreq = mix(64.0, 128.0, uSilkBands.z);
    float warp = contourLine(vWorldXZ.x + vWave * 0.06, weaveFreq / TERRAIN_SIZE, 1.12);
    float weft = contourLine(vWorldXZ.y + vWave * 0.06, weaveFreq / TERRAIN_SIZE, 1.12);
    float weave = clamp(warp * 0.65 + weft * 0.65, 0.0, 1.0);

    float sssBase = clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0);
    float sss = pow(max(sssBase, 1e-4), 2.4) * (0.45 + 0.55 * vMask);
    float anisoArg = 1.0 - abs(dot(N, normalize(vec3(0.7, 0.3, -0.5))));
    float aniso = pow(max(anisoArg, 1e-4), 3.0);

    vec3 deepCharcoal = vec3(0.105, 0.092, 0.118);
    vec3 warmSilk = uSilkBands.x * vec3(0.88, 0.58, 0.32)
                  + uSilkBands.y * vec3(0.88, 0.72, 0.48)
                  + uSilkBands.z * vec3(0.92, 0.88, 0.82);
    vec3 champagne = mix(vec3(0.97, 0.89, 0.74), vec3(0.98, 0.96, 0.92), uSilkBands.z * 0.65);

    vec3 silkCol = mix(deepCharcoal, vec3(0.26, 0.20, 0.22), NdotL * 0.68 + sss * 0.46);
    silkCol += warmSilk * (weave * (0.24 + uSilkBands.z * 0.14) + aniso * 0.24 + smoothstep(0.14, 0.92, vEnergy) * 0.36);
    silkCol += champagne * (minorContour * 0.38 + majorContour * 0.76 + waveEcho * 0.52);
    silkCol += vec3(0.95, 0.78, 0.48) * (cursorGlow * 0.52 + cursorRing * 0.82);

    float silkAlpha = clamp(0.72 + weave * 0.16 + majorContour * 0.12 + vMask * 0.14, 0.64, 0.98);
    finalColor += silkCol * uEpochWeights.z;
    finalAlpha = mix(finalAlpha, silkAlpha, uEpochWeights.z);
  }

  // ------------------------------------------------------------------
  // EPOCH IV: MAGNETIC AURORA (磁力极光试听室)
  // ------------------------------------------------------------------
  if (uEpochWeights.w > 0.002) {
    vec3 obsidian = vec3(0.025, 0.032, 0.062);
    float elevNorm = clamp((vElevation + 0.6) * 0.42, 0.0, 1.0);
    vec3 aurPrimary = uChamberTint;
    vec3 aurViolet = vec3(0.50, 0.44, 1.0);
    vec3 aurCoral = vec3(1.0, 0.48, 0.36);

    vec3 spectrumCol = mix(aurViolet, aurPrimary, smoothstep(0.15, 0.72, elevNorm + uAudioBands.y * 0.24));
    spectrumCol = mix(spectrumCol, aurCoral, smoothstep(0.55, 1.05, elevNorm + vEnergy * 0.42 + uAudioBands.z * 0.35));

    float contourGlow = minorContour * 0.58 + majorContour * 1.12 + waveEcho * 0.85;
    vec3 aurCol = obsidian * (0.65 + NdotL * 0.55);
    aurCol += spectrumCol * (contourGlow * (0.76 + uAudioBands.z * 0.55) + fresnel * 0.52);
    aurCol += spectrumCol * smoothstep(0.12, 1.1, vEnergy) * 0.38;
    aurCol += aurPrimary * (cursorGlow * 0.68 + cursorRing * 1.05);
    aurCol = mix(vec3(0.020, 0.026, 0.050), aurCol, mix(0.22, 1.0, vMask));

    finalColor += aurCol * uEpochWeights.w;
  }

  // Act 05 calm industrial graphite attenuation
  vec3 graphiteShade = vec3(0.11, 0.12, 0.15) + vec3(0.32, 0.34, 0.39) * majorContour * 0.45;
  finalColor = mix(finalColor, graphiteShade, clamp(uAct5Dim * 0.72, 0.0, 0.85));

  float outerAlpha = smoothstep(0.0, 0.14, vMask + 0.12) * mix(1.0, 0.38, uAct5Dim);
  fragColor = vec4(finalColor, finalAlpha * outerAlpha);
}
`;

export const FIBER_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aGridUv;
layout(location = 1) in float aLineKind;

uniform mat4 uViewProj;
uniform sampler2D uSimTex;
uniform float uSimGridSize;
uniform float uTime;
uniform vec4 uEpochWeights;
uniform vec4 uAudioBands;
uniform vec3 uSilkBands;

out float vLineEnergy;
out float vMask;
out float vLineKind;

${TERRAIN_SHARED_GLSL}

void main() {
  vec2 wxz = (aGridUv - 0.5) * TERRAIN_SIZE;
  float mask = terrainMask(wxz);
  vMask = mask;
  vLineKind = aLineKind;

  float baseH = evaluateBaseTerrain(wxz, uEpochWeights);
  vec2 sim = sampleSimBilinear(uSimTex, aGridUv, uSimGridSize);
  float tremor = audioTremor(wxz, uTime, uAudioBands);

  float bandFreqScale = uSilkBands.x * 0.65 + uSilkBands.y * 1.0 + uSilkBands.z * 1.85;
  float stringVib = (uAudioBands.z * 0.032 + sim.y * 0.025 + uSilkBands.z * 0.012)
    * sin((aGridUv.x * 48.0 + aGridUv.y * 36.0) * bandFreqScale + uTime * (10.0 + uSilkBands.z * 12.0));
  float y = baseH + sim.x * (0.28 + 0.72 * mask) + tremor + 0.014 + stringVib * mask;

  vLineEnergy = sim.y + uAudioBands.z * 0.4 + uSilkBands.z * 0.25;
  gl_Position = uViewProj * vec4(wxz.x, y, wxz.y, 1.0);
}
`;

export const FIBER_FRAG = `#version 300 es
precision highp float;

in float vLineEnergy;
in float vMask;
in float vLineKind;

out vec4 fragColor;

uniform vec4 uEpochWeights;
uniform vec4 uAudioBands;
uniform vec3 uChamberTint;
uniform float uAct5Dim;

void main() {
  vec3 inkFiber = vec3(0.22, 0.20, 0.18);
  vec3 mercFiber = vec3(0.32, 0.42, 0.56);
  vec3 silkFiber = mix(vec3(0.94, 0.83, 0.65), vec3(0.98, 0.94, 0.88), vLineKind);
  vec3 aurFiber = mix(uChamberTint, vec3(0.55, 0.48, 1.0), vLineKind);

  vec3 col = inkFiber * uEpochWeights.x
           + mercFiber * uEpochWeights.y
           + silkFiber * uEpochWeights.z
           + aurFiber * uEpochWeights.w;

  float epochOpacity = uEpochWeights.x * 0.055
                     + uEpochWeights.y * 0.075
                     + uEpochWeights.z * 0.44
                     + uEpochWeights.w * 0.28;

  float boost = 1.0 + clamp(vLineEnergy, 0.0, 1.4) * 0.85 + uAudioBands.w * 0.4;
  float alpha = epochOpacity * boost * smoothstep(0.05, 0.35, vMask) * (1.0 - uAct5Dim * 0.82);

  fragColor = vec4(col, clamp(alpha, 0.0, 0.82));
}
`;

export const PARTICLE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aSeed;

uniform mat4 uViewProj;
uniform sampler2D uSimTex;
uniform float uSimGridSize;
uniform float uTime;
uniform float uPixelRatio;
uniform vec4 uEpochWeights;
uniform vec4 uAudioBands;
uniform vec3 uSilkBands;

out float vEnergy;
out float vSeed;
out float vMask;

${TERRAIN_SHARED_GLSL}

void main() {
  float driftSpeed = aSeed.w * (0.014 + uEpochWeights.w * 0.025 + uAudioBands.y * 0.018 + uSilkBands.z * 0.012);
  vec2 uv = fract(aSeed.xy + vec2(
    sin(uTime * 0.22 + aSeed.z * 6.2831) * 0.025 + uTime * driftSpeed,
    cos(uTime * 0.19 + aSeed.z * 4.7123) * 0.025 - uTime * driftSpeed * 0.45
  ));
  vec2 wxz = (uv - 0.5) * TERRAIN_SIZE;
  float mask = terrainMask(wxz);
  vMask = mask;
  vSeed = aSeed.z;

  float baseH = evaluateBaseTerrain(wxz, uEpochWeights);
  vec2 sim = sampleSimBilinear(uSimTex, uv, uSimGridSize);
  float tremor = audioTremor(wxz, uTime, uAudioBands);

  float loft = 0.04 + (uEpochWeights.w * 0.72 + uEpochWeights.z * (0.26 + uSilkBands.z * 0.18) + uEpochWeights.x * 0.12)
    * (0.15 + 0.85 * fract(aSeed.z * 7.13 + uTime * 0.09))
    * (0.45 + sim.y * 0.85 + uAudioBands.z * 0.75);

  float y = baseH + sim.x * (0.28 + 0.72 * mask) + tremor + loft * mask;

  vEnergy = sim.y + uAudioBands.z * 0.5;
  gl_Position = uViewProj * vec4(wxz.x, y, wxz.y, 1.0);

  float baseSize = (1.5 + aSeed.z * 2.2) * uPixelRatio;
  float epochSize = mix(1.0, 1.42, uEpochWeights.w + uEpochWeights.y * 0.35);
  gl_PointSize = clamp(baseSize * epochSize * (0.85 + vEnergy * 0.45), 1.4, 8.5);
}
`;

export const PARTICLE_FRAG = `#version 300 es
precision highp float;

in float vEnergy;
in float vSeed;
in float vMask;

out vec4 fragColor;

uniform vec4 uEpochWeights;
uniform vec3 uChamberTint;
uniform float uAct5Dim;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float soft = pow(max(1.0 - d, 1e-4), 1.8);

  vec3 inkCol = vec3(0.28, 0.22, 0.18);
  vec3 mercCol = vec3(0.25, 0.42, 0.70);
  vec3 silkCol = vec3(0.96, 0.82, 0.55);
  vec3 aurCol = mix(uChamberTint, vec3(0.62, 0.48, 1.0), vSeed);

  vec3 col = inkCol * uEpochWeights.x
           + mercCol * uEpochWeights.y
           + silkCol * uEpochWeights.z
           + aurCol * uEpochWeights.w;

  float alphaScale = uEpochWeights.x * 0.16
                   + uEpochWeights.y * 0.30
                   + uEpochWeights.z * 0.50
                   + uEpochWeights.w * 0.86;

  float alpha = soft * alphaScale * smoothstep(0.08, 0.4, vMask)
              * (0.5 + clamp(vEnergy, 0.0, 1.0) * 0.5)
              * (1.0 - uAct5Dim * 0.86);
  fragColor = vec4(col, alpha);
}
`;
