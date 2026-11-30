import { GLSL_NOISE } from './common';

/**
 * 8 distinct original generative GLSL visualizers for KJW Labs' 8 AI research experiments.
 * Shared between Chapter 3's 3D curved monolith cards and the Detail Optical Chamber.
 */
export const RESEARCH_ARTWORK_GLSL = /* glsl */ `
  ${GLSL_NOISE}

  vec3 renderResearchArt(vec2 uv, float time, int mode, vec3 colA, vec3 colB, float hover) {
    vec2 p = (uv - 0.5) * vec2(1.6, 1.0);
    float t = time * (0.45 + hover * 0.28);

    if (mode == 0) {
      // AETHER-7: 4D Spatial World Simulator — luminous fluid-wave terrain & contour rings
      float r = length(p);
      float n1 = snoise(vec3(p * 2.4, t * 0.5));
      float n2 = snoise(vec3(p * 5.2 + n1 * 0.9, t * 0.8));
      float contour = smoothstep(0.06, 0.0, abs(fract(n1 * 4.5 + r * 2.2 - t * 0.35) - 0.5));
      float sphere = smoothstep(0.46, 0.14, r) * (0.5 + 0.5 * n2);
      vec3 c = mix(vec3(0.02, 0.05, 0.11), colB * 0.55, smoothstep(-0.3, 0.7, n1));
      c += colA * contour * (0.55 + 0.45 * sphere);
      c += mix(colA, vec3(1.0), 0.35) * pow(sphere, 2.0) * 0.85;
      return c;
    }

    if (mode == 1) {
      // PRISM DIFFUSION: Spectral Neural Light Transport — razor-sharp dispersive caustic filaments
      vec2 q = p * 2.2;
      float v = 0.0;
      float vR = 0.0;
      float vB = 0.0;
      for (int i = 0; i < 4; i++) {
        float fi = float(i) + 1.0;
        q = mat2(0.8, -0.6, 0.6, 0.8) * q;
        float ph = q.x * (2.6 * fi) + t * (0.65 * fi) + cos(q.y * 2.4 * fi - t * 0.8);
        v  += abs(sin(ph));
        vR += abs(sin(ph + 0.14));
        vB += abs(sin(ph - 0.14));
      }
      float cG = pow(1.0 - clamp(v / 4.0, 0.0, 1.0), 4.2);
      float cR = pow(1.0 - clamp(vR / 4.0, 0.0, 1.0), 4.2);
      float cB = pow(1.0 - clamp(vB / 4.0, 0.0, 1.0), 4.2);
      float grid = smoothstep(0.03, 0.0, abs(fract(p.x * 8.0) - 0.5)) * 0.12
                 + smoothstep(0.03, 0.0, abs(fract(p.y * 8.0) - 0.5)) * 0.12;
      vec3 spec = vec3(cR, cG, cB);
      vec3 c = vec3(0.02, 0.015, 0.055) + colA * grid;
      c += spec * mix(colA, colB, uv.x) * 1.85;
      c += vec3(0.92, 0.88, 1.0) * pow(cG, 2.2) * 0.8;
      return c;
    }

    if (mode == 2) {
      // SYNAPSE ATLAS: Mechanistic Circuit Topology — hyperbolic neural constellation
      vec2 g = p * 3.4;
      vec2 id = floor(g);
      vec2 gv = fract(g) - 0.5;
      float minD = 10.0;
      float web = 0.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 offs = vec2(float(x), float(y));
          float h = hash12(id + offs);
          vec2 pt = offs + 0.36 * vec2(sin(t + h * 6.28), cos(t * 0.8 + h * 9.12)) - gv;
          float d = length(pt);
          minD = min(minD, d);
          web += smoothstep(0.06, 0.0, abs(d - 0.46)) * 0.22;
        }
      }
      float node = smoothstep(0.14, 0.02, minD);
      float pulse = 0.6 + 0.4 * sin(t * 2.0 + length(p) * 6.0);
      vec3 c = vec3(0.05, 0.03, 0.02);
      c += colB * web * pulse * 0.85;
      c += mix(colA, vec3(1.0, 0.96, 0.85), 0.4) * node * 1.4;
      c += colA * exp(-length(p) * 1.9) * 0.32;
      return c;
    }

    if (mode == 3) {
      // KINETIC MIND: Continuous Latent Action Manifold — flowing phase-space ribbons
      float ribbons = 0.0;
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float yOff = (fi - 2.5) * 0.14;
        float curve = sin(p.x * 3.8 + t * (1.0 + fi * 0.15) + fi) * 0.18
                    + cos(p.x * 7.2 - t * 0.9 + fi * 1.7) * 0.06;
        float dist = abs(p.y - yOff - curve);
        ribbons += smoothstep(0.032, 0.004, dist) * (0.55 + 0.45 * sin(p.x * 2.5 - t + fi));
      }
      float bgNoise = snoise(vec3(p * 2.2, t * 0.35)) * 0.5 + 0.5;
      vec3 c = mix(vec3(0.01, 0.06, 0.06), colB * 0.25, bgNoise);
      c += mix(colA, colB, uv.y) * ribbons * 0.95;
      return c;
    }

    if (mode == 4) {
      // ECHO LATENT: Spatial Acoustic Field Synthesis — crisp high-frequency standing wave interference
      vec2 s1 = vec2(sin(t * 0.5) * 0.36, cos(t * 0.4) * 0.2);
      vec2 s2 = vec2(-sin(t * 0.45) * 0.38, sin(t * 0.6) * 0.22);
      vec2 s3 = vec2(0.0, cos(t * 0.35) * 0.14);
      float w1 = sin(length(p - s1) * 44.0 - t * 4.5);
      float w2 = sin(length(p - s2) * 44.0 - t * 4.0);
      float w3 = sin(length(p - s3) * 32.0 - t * 3.2);
      float field = (w1 + w2 + w3) / 3.0;
      float contour = smoothstep(0.14, 0.0, abs(field));
      float crest = pow(max(field, 0.0), 3.6);
      vec3 c = vec3(0.03, 0.012, 0.032);
      c += mix(colB, colA, uv.x) * contour * 0.75;
      c += mix(colA, vec3(1.0, 0.88, 0.94), 0.35) * crest * 0.95;
      return c;
    }

    if (mode == 5) {
      // HELIOS REASONER: Neuro-Symbolic Geometry Prover — rotating geodesic lattice
      float a = atan(p.y, p.x) + t * 0.22;
      float r = length(p);
      float poly6 = cos(floor(0.5 + a / 1.0472) * 1.0472 - a) * r;
      float poly3 = cos(floor(0.5 + (a - t * 0.4) / 2.0944) * 2.0944 - (a - t * 0.4)) * r;
      float lines = smoothstep(0.018, 0.002, abs(fract(poly6 * 5.0 - t * 0.2) - 0.5) * 0.2)
                  + smoothstep(0.016, 0.002, abs(poly3 - 0.28));
      float rays = smoothstep(0.04, 0.0, abs(sin(a * 6.0))) * exp(-r * 2.0);
      vec3 c = vec3(0.02, 0.04, 0.11);
      c += colA * lines * 0.78 + colB * rays * 1.1;
      c += vec3(0.8, 0.92, 1.0) * exp(-r * 4.8) * 0.9;
      return c;
    }

    if (mode == 6) {
      // VORTEX FIELDS: Differentiable Neural CFD — curl-advected turbulent plasma
      vec3 q = vec3(p * 2.6, t * 0.35);
      vec3 curl = curlNoise(q);
      float f = snoise(q + curl * 1.15);
      float f2 = snoise(q * 2.1 - curl * 0.8);
      float ridge = 1.0 - abs(f * 0.7 + f2 * 0.3);
      vec3 c = vec3(0.03, 0.02, 0.08);
      c += mix(colA, colB, smoothstep(-0.4, 0.6, f2)) * pow(ridge, 2.4) * 1.25;
      c += vec3(0.85, 0.94, 1.0) * pow(ridge, 6.0) * 0.65;
      return c;
    }

    // Mode 7 — POLYGLOT CORE: Cross-Sensory Hyperspherical Alignment
    float r = length(p);
    float a = atan(p.y, p.x);
    float rings = 0.0;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float rad = 0.12 + fi * 0.095 + sin(a * (2.0 + fi) + t * (1.2 - fi * 0.15)) * 0.025;
      rings += smoothstep(0.018, 0.002, abs(r - rad));
    }
    float warp = snoise(vec3(p * 3.0, t * 0.4)) * 0.5 + 0.5;
    vec3 c = mix(vec3(0.05, 0.04, 0.02), colB * 0.22, warp);
    c += mix(colA, colB, sin(a + t) * 0.5 + 0.5) * rings * 1.05;
    c += colA * exp(-r * 3.4) * 0.55;
    return c;
  }
`;
