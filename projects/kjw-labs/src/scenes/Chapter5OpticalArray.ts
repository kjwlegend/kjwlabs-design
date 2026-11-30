import * as THREE from 'three';
import { FXScene, FrameContext } from '../engine/FXScene';
import { OPTICAL_REELS, OpticalReelMeta } from '../data/research';
import { GLSL_NOISE, GLSL_OPTICS } from '../shaders/common';
import {
  createHexBevelFrameGeometry,
  createPrismEdgeMesh,
  createSpatialTextTexture,
} from './geometryHelpers';

interface FlankingBlade {
  group: THREE.Group;
  edgeMat: THREE.LineBasicMaterial;
  baseX: number;
  baseZ: number;
  normX: number;
  side: number;
  currentRotY: number;
}

interface ParallaxShard {
  group: THREE.Group;
  basePos: THREE.Vector3;
  speed: number;
  phase: number;
}

export interface OpticalReelState {
  index: number;
  reel: OpticalReelMeta;
  autoProgress: number; // 0..1 progress bar within current auto-cycle interval
  autoCycle: boolean;
}

/**
 * Chapter 5 (index 4): 05 // DIFFRACTION — Live Optical Field Reel & Particle Dispersion Chamber (260vh)
 *
 * 100% Original "Architecture of Light" 5-Layer Synchronized Pipeline:
 * 1. Live Procedural Optical Film Reel FBO (`fieldRT` 512x288, or drop-in HTMLVideoElement via `setVideoSource`):
 *    Synthesizes 5 wildly distinct, cinema-contrast AI Light Field Reels on the GPU every frame
 *    (Solar Caustic, Prism Nebula, Cherenkov Pulse, Emerald Matrix, Eclipse Corona) with subtle embedded
 *    ghostly telemetry typography & organic wipe transitions between reels.
 * 2. Blurred Volumetric Cinema Light Fog:
 *    Soft multi-ring Gaussian projection of the live field dissolving seamlessly into obsidian space.
 * 3. Screen-Space Volumetric Radial Light Shafts (God Rays) streaming through the central aperture.
 * 4. 24,000 Live-Field-Sampled Dual-Blend 3D Bokeh Particles:
 *    - 18,000 Painterly Stipple & Optical Bokeh Discs (NormalBlending -> real dark-grain occlusion & filmic depth!)
 *    - 6,000 Incandescent Highlight Sparks (AdditiveBlending -> bright bokeh peaks feeding Bloom & Streak!)
 *    Every particle samples `tField` in the vertex shader for real-time RGB color + luminance-driven +Z extrusion,
 *    cursor vortex swirl, reel-switch kinetic shockwave, and shutter parting!
 * 5. Sculptural Beveled Hexagonal Crystal Aperture + Intersecting Parabolic Glass Ribbons + 14 Flanking Louver Blades
 *    + 6 Obsidian Parallax Micro-Prisms — ALL sampling `tField` live for real-time IBL refraction & rim-lighting!
 */
export class Chapter5OpticalArray extends FXScene {
  // Offscreen Live Optical Field FBO (512x288 16:9 cinema buffer)
  private readonly fieldRT: THREE.WebGLRenderTarget;
  private readonly fieldScene = new THREE.Scene();
  private readonly fieldCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly fieldGenMat: THREE.ShaderMaterial;
  private readonly telemetryTexs: THREE.CanvasTexture[] = [];

  // Optional external HTMLVideoElement hook (zero MP4 required today; 1-line drop-in tomorrow!)
  private videoTexture: THREE.VideoTexture | null = null;
  private activeFieldTex: THREE.Texture;

  // Main scene visual layers
  private readonly ambientFogMat: THREE.ShaderMaterial;
  private readonly godRayMat: THREE.ShaderMaterial;
  private readonly stippleMat: THREE.ShaderMaterial;
  private readonly sparkMat: THREE.ShaderMaterial;
  private readonly iblGlassMat: THREE.ShaderMaterial;
  private readonly coreFacetMat: THREE.ShaderMaterial;
  private readonly shardMat: THREE.ShaderMaterial;

  private readonly apertureGroup = new THREE.Group();
  private readonly innerCoreGroup = new THREE.Group();
  private readonly ribbonGroup = new THREE.Group();
  private readonly blades: FlankingBlade[] = [];
  private readonly shards: ParallaxShard[] = [];

  // Interactive Reel Indexer & Auto-Cycle State
  private reelFromIndex = 0;
  private reelToIndex = 0;
  private reelBlend = 1.0;
  private switchPulse = 0.0;
  private autoCycle = true;
  private autoElapsed = 0.0;
  private readonly autoDuration = 8.5;

  private readonly currentAccent = new THREE.Color(OPTICAL_REELS[0].accent);
  private readonly targetAccent = new THREE.Color(OPTICAL_REELS[0].accent);

  constructor() {
    super(40, 0.1, 120);
    this.accentColor.copy(this.currentAccent);
    this.camera.position.set(0, 0, 10.6);

    // -------------------------------------------------------------------------
    // LAYER 0: Live Procedural Optical Field Reel FBO (512 x 288)
    // -------------------------------------------------------------------------
    this.fieldRT = new THREE.WebGLRenderTarget(512, 288, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      stencilBuffer: false,
    });
    this.activeFieldTex = this.fieldRT.texture;

    // Pre-bake ghostly optical telemetry text plates (embedded subtly into the blurred cinema field)
    OPTICAL_REELS.forEach((reel) => {
      const tex = createSpatialTextTexture({
        width: 1024,
        height: 576,
        draw: (ctx) => {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.font = '600 22px "JetBrains Mono", monospace';
          ctx.fillText(`KJW LABS // ${reel.code}`, 120, 215);

          ctx.fillStyle = '#ffffff';
          ctx.font = '700 54px "Space Grotesk", sans-serif';
          ctx.fillText(reel.telemetryLine1, 120, 282);

          ctx.fillStyle = 'rgba(235, 244, 255, 0.65)';
          ctx.font = '400 24px "JetBrains Mono", monospace';
          ctx.fillText(reel.telemetryLine2, 120, 332);

          // Subtle architectural calibration bar
          ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
          ctx.fillRect(120, 366, 210, 3);
        },
      });
      this.telemetryTexs.push(tex);
    });

    this.fieldGenMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;

        uniform float uTime;
        uniform int uReelFrom;
        uniform int uReelTo;
        uniform float uReelBlend;
        uniform vec2 uMouse;
        uniform sampler2D uTextFrom;
        uniform sampler2D uTextTo;

        ${GLSL_NOISE}

        // High-contrast cinema-grade procedural Optical Field Reels (preserving ~45% deep dark voids for rich chiaroscuro!)
        vec3 evalReel(vec2 uv, float t, int mode, sampler2D tText) {
          vec2 p = (uv - 0.5) * vec2(1.777, 1.0);
          p += uMouse * 0.06;

          float nA = snoise(vec3(p * 2.1, t * 0.28));
          float nB = snoise(vec3(p * 4.4 + vec2(nA * 0.9, -t * 0.22), t * 0.36));
          float nC = snoise(vec3(p * 8.2 - vec2(t * 0.3, nB * 0.7), t * 0.45));
          float r = length(p);

          vec3 col = vec3(0.0);

          // High-contrast chiaroscuro sculptural carving: ~55% deep obsidian shadow voids so bright pockets feel cinematic!
          float pocketMask = smoothstep(-0.18, 0.58, nA * 0.62 + nB * 0.48);

          if (mode == 0) {
            // 01 · SOLAR CAUSTIC: Deep volcanic obsidian + molten amber-gold & crimson ember pockets
            vec2 q = p + vec2(nA * 0.34, nB * 0.28);
            float ridge = pow(max(1.0 - abs(snoise(vec3(q * 3.0, t * 0.24))), 1e-4), 4.0);
            float upperArc = exp(-pow(length(p - vec2(0.05, 0.28)) * 3.1, 2.0));
            float centerHeat = exp(-pow(length(p - vec2(0.0, -0.05)) * 3.2, 2.0));
            float rightEmber = exp(-pow(length(p - vec2(0.54, 0.14)) * 3.4, 2.0)) * pocketMask;
            col += vec3(0.55, 0.12, 0.03) * centerHeat * 0.72;
            col += vec3(1.05, 0.34, 0.05) * (centerHeat * 0.52 + ridge * 0.58) * (0.35 + 0.65 * pocketMask);
            col += vec3(1.32, 0.84, 0.16) * (upperArc * 0.85 * pocketMask + pow(max(ridge, 1e-4), 2.2) * 0.65);
            col += vec3(0.82, 0.64, 0.12) * rightEmber * 0.78;
          } else if (mode == 1) {
            // 02 · PRISM NEBULA: Velvety dark violet void + piercing magenta, electric cyan & amber spectral pockets
            vec2 q = p + vec2(nB * 0.28, -nA * 0.28);
            float slit = pow(max(0.5 + 0.5 * sin(q.x * 9.0 + nA * 4.2 - t * 1.0), 1e-4), 4.2);
            float coreBurst = exp(-pow(length(p - vec2(0.04, -0.04)) * 3.4, 2.0));
            float cyanWing = exp(-pow(length(p - vec2(-0.36, 0.06)) * 3.2, 2.0));
            float goldEdge = exp(-pow(abs(p.x - 0.56) * 6.4, 2.0)) * pocketMask;
            col += vec3(1.12, 0.18, 0.82) * (coreBurst * 0.82 * (0.45 + 0.55 * pocketMask) + slit * 0.35 * pocketMask);
            col += vec3(0.12, 0.78, 1.12) * (cyanWing * 0.78 * pocketMask + pow(max(nB, 0.0), 3.0) * 0.45);
            col += vec3(0.95, 0.74, 0.18) * goldEdge * 0.72;
          } else if (mode == 2) {
            // 03 · CHERENKOV PULSE: Deep abyssal indigo + crisp sapphire phase arcs & cobalt-cyan crests
            float wave = sin(r * 13.0 - t * 2.2 + nA * 3.0);
            float rings = pow(max(wave * 0.5 + 0.5, 1e-4), 5.5) * smoothstep(1.0, 0.08, r);
            float upperArc = exp(-pow(length(p - vec2(0.0, 0.28)) * 2.8, 2.0)) * pocketMask;
            float leftArc = exp(-pow(abs(p.x + 0.66 + nB * 0.12) * 7.2, 2.0));
            col += vec3(0.06, 0.28, 1.18) * (upperArc * 0.92 + rings * 0.85);
            col += vec3(0.22, 0.82, 1.32) * (leftArc * 0.75 + pow(max(rings, 1e-4), 2.4) * 0.82);
            col += vec3(0.68, 0.18, 1.05) * smoothstep(0.32, 0.88, nB) * smoothstep(0.85, 0.12, r) * 0.48;
          } else if (mode == 3) {
            // 04 · EMERALD MATRIX: Deep forest-obsidian + bioluminescent emerald aurora & acid-gold dust
            float curtain = pow(max(0.5 + 0.5 * sin(p.x * 7.5 + nA * 3.8 + t * 0.65), 1e-4), 4.0);
            float band = exp(-pow((p.y - 0.1 + nA * 0.18) * 4.4, 2.0)) * (0.4 + 0.6 * pocketMask);
            float rightSparks = exp(-pow(length(p - vec2(0.46, 0.2)) * 3.0, 2.0)) * pocketMask;
            col += vec3(0.05, 0.98, 0.62) * (band * 0.92 + curtain * 0.42 * pocketMask);
            col += vec3(0.76, 1.02, 0.14) * (rightSparks * 0.85 + pow(max(nC * 0.5 + 0.5, 1e-4), 6.0) * 0.75);
            col += vec3(0.18, 0.68, 0.92) * exp(-pow(length(p - vec2(-0.24, -0.14)) * 3.4, 2.0)) * 0.52;
          } else {
            // 05 · ECLIPSE CORONA: Deep charcoal-violet space + molten champagne-gold eclipse halo & violet dust
            float ringDist = abs(r - (0.31 + nA * 0.04));
            float corona = exp(-pow(ringDist * 10.5, 2.0));
            float flare = exp(-pow(abs(p.y - 0.04) * 9.5, 2.0)) * exp(-abs(p.x) * 3.2);
            float halo = exp(-pow(length(p - vec2(0.0, 0.24)) * 3.0, 2.0)) * pocketMask;
            col += vec3(1.18, 0.82, 0.28) * (corona * 0.95 + halo * 0.62);
            col += vec3(0.58, 0.28, 1.08) * smoothstep(0.18, 0.82, nB) * smoothstep(0.92, 0.16, r) * 0.62;
            col += vec3(1.25, 1.12, 0.88) * flare * 0.65;
          }

          // Embed subtle ghostly optical telemetry text drifting across left-center of the dark cinema field
          vec2 txtUv = uv + vec2(sin(t * 0.25) * 0.014 + nA * 0.01, cos(t * 0.2) * 0.01);
          float txtMask = texture2D(tText, clamp(txtUv, 0.001, 0.999)).a;
          float txtReveal = smoothstep(0.05, 0.65, nA * 0.5 + 0.55) * 0.34;
          col += mix(col + vec3(0.28), vec3(0.95, 0.92, 0.88), 0.5) * txtMask * txtReveal;

          // Strong chiaroscuro top/bottom/corner vignette keeps HUD readable & center richly dramatic
          float vig = smoothstep(1.06, 0.16, r) * smoothstep(0.98, 0.72, uv.y);
          return clamp(col * vig, vec3(0.0), vec3(1.55));
        }

        void main() {
          if (uReelBlend >= 0.999 || uReelFrom == uReelTo) {
            gl_FragColor = vec4(evalReel(vUv, uTime, uReelTo, uTextTo), 1.0);
            return;
          }
          vec3 colA = evalReel(vUv, uTime, uReelFrom, uTextFrom);
          vec3 colB = evalReel(vUv, uTime, uReelTo, uTextTo);
          // Organic diagonal optical dissolve between reels
          float n = snoise(vec3(vUv * 5.0, uTime * 0.4)) * 0.18;
          float sweep = smoothstep(0.0, 1.0, clamp((uReelBlend * 1.45 - 0.22) + (vUv.x - 0.5) * 0.35 + n, 0.0, 1.0));
          gl_FragColor = vec4(mix(colA, colB, sweep), 1.0);
        }
      `,
      uniforms: {
        uTime: { value: 0 },
        uReelFrom: { value: 0 },
        uReelTo: { value: 0 },
        uReelBlend: { value: 1.0 },
        uMouse: { value: new THREE.Vector2() },
        uTextFrom: { value: this.telemetryTexs[0] },
        uTextTo: { value: this.telemetryTexs[0] },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.fieldScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fieldGenMat));

    // -------------------------------------------------------------------------
    // LAYER 1: Blurred Volumetric Cinema Light Fog Backdrop (ZERO hard edges!)
    // -------------------------------------------------------------------------
    this.ambientFogMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tField;
        uniform float uTime;
        uniform float uShutter;

        ${GLSL_NOISE}

        void main() {
          // 9-tap soft cinema projector bokeh blur of the live field
          vec2 off = vec2(0.022, 0.036);
          vec3 blur = texture2D(tField, vUv).rgb * 0.24;
          blur += texture2D(tField, clamp(vUv + vec2( off.x,  0.0), 0.01, 0.99)).rgb * 0.11;
          blur += texture2D(tField, clamp(vUv + vec2(-off.x,  0.0), 0.01, 0.99)).rgb * 0.11;
          blur += texture2D(tField, clamp(vUv + vec2( 0.0,  off.y), 0.01, 0.99)).rgb * 0.11;
          blur += texture2D(tField, clamp(vUv + vec2( 0.0, -off.y), 0.01, 0.99)).rgb * 0.11;
          blur += texture2D(tField, clamp(vUv + vec2( off.x,  off.y) * 1.45, 0.01, 0.99)).rgb * 0.08;
          blur += texture2D(tField, clamp(vUv + vec2(-off.x,  off.y) * 1.45, 0.01, 0.99)).rgb * 0.08;
          blur += texture2D(tField, clamp(vUv + vec2( off.x, -off.y) * 1.45, 0.01, 0.99)).rgb * 0.08;
          blur += texture2D(tField, clamp(vUv + vec2(-off.x, -off.y) * 1.45, 0.01, 0.99)).rgb * 0.08;

          // Organic fog erosion mask so the cinema light floats naturally in deep obsidian space
          vec2 c = vUv - 0.5;
          float rad = length(c * vec2(1.25, 1.38));
          float n = snoise(vec3(vUv * 3.5, uTime * 0.14)) * 0.14;
          float fogMask = smoothstep(0.68, 0.14, rad + n);

          // Deep obsidian void + subtle corner atmospheric sheen + restrained warm/cool cinema haze
          vec3 voidCol = mix(vec3(0.012, 0.022, 0.036), vec3(0.004, 0.006, 0.012), smoothstep(0.0, 0.85, length(vUv - vec2(0.08, 0.08))));
          vec3 col = voidCol + blur * fogMask * 0.46;

          // Parting shutter corridor darkens center cleanly into Ch6's deep hexagonal tunnel
          float slitVoid = smoothstep(0.02, 0.34, abs(vUv.x - 0.5)) * uShutter + (1.0 - uShutter);
          col *= mix(0.28, 1.0, slitVoid);

          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(1.15)), 1.0);
        }
      `,
      uniforms: {
        tField: { value: this.activeFieldTex },
        uTime: { value: 0 },
        uShutter: { value: 0 },
      },
      depthWrite: false,
    });
    const fogMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 13.5), this.ambientFogMat);
    fogMesh.position.set(0, 0, -5.8);
    fogMesh.renderOrder = 0;
    this.scene.add(fogMesh);

    // -------------------------------------------------------------------------
    // LAYER 2: Screen-Space Volumetric Radial Light Shafts (God Rays)
    // -------------------------------------------------------------------------
    this.godRayMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tField;
        uniform float uShutter;

        void main() {
          vec2 center = vec2(0.5, 0.48);
          vec2 delta = (vUv - center) * 0.075;
          vec2 cur = vUv;
          vec3 acc = vec3(0.0);
          float decay = 1.0;
          for (int i = 0; i < 7; i++) {
            cur -= delta;
            vec3 s = texture2D(tField, clamp(cur, 0.01, 0.99)).rgb;
            float l = dot(s, vec3(0.299, 0.587, 0.114));
            acc += s * smoothstep(0.36, 1.15, l) * decay;
            decay *= 0.82;
          }
          acc *= 0.038;
          float radialFade = smoothstep(0.52, 0.06, length(vUv - center));
          gl_FragColor = vec4(acc * radialFade * (1.0 - uShutter * 0.85), 1.0);
        }
      `,
      uniforms: {
        tField: { value: this.activeFieldTex },
        uShutter: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const rayMesh = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 10.5), this.godRayMat);
    rayMesh.position.set(0, 0, -2.4);
    rayMesh.renderOrder = 5;
    this.scene.add(rayMesh);

    // -------------------------------------------------------------------------
    // LAYER 3: 24,000 Live-Field-Sampled Dual-Blend 3D Bokeh Particle Cloud!
    //   Pass 3A: 18,000 Normal-Blended Painterly Stipple & Optical Bokeh Discs
    //   Pass 3B:  6,000 Additive Incandescent Bokeh Sparks (Bloom Highlights)
    // -------------------------------------------------------------------------
    const stippleCount = 18000;
    const stippleGeo = this.buildFieldParticleGeometry(stippleCount, false);
    this.stippleMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec2 aHomeUv;
        attribute vec3 aSeed;
        attribute float aSize;

        uniform sampler2D tField;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uSwitchPulse;
        uniform float uShutter;

        varying vec3 vCol;
        varying float vLuma;
        varying float vAlpha;
        varying float vSeed;

        void main() {
          vec3 pos = position;
          vec3 fCol = texture2D(tField, aHomeUv).rgb;
          float luma = dot(fCol, vec3(0.299, 0.587, 0.114));

          // 1. LUMINANCE-DRIVEN +Z EXTRUSION: Bright film highlights surge violently toward camera!
          float zBurst = pow(max(luma, 1e-4), 1.25) * 3.6 - 1.15;
          pos.z += zBurst;

          // 2. Fast 3-harmonic organic helical turbulence drift (zero GPU vertex noise stall!)
          float p1 = pos.y * 0.65 + uTime * 0.52 + aSeed.x * 6.2831;
          float p2 = pos.x * 0.55 - uTime * 0.44 + aSeed.y * 6.2831;
          float p3 = pos.z * 0.48 + uTime * 0.36 + aSeed.z * 6.2831;
          vec3 drift = vec3(
            sin(p1) * cos(p3) + 0.4 * sin(p2 * 1.6),
            cos(p2) * sin(p1 * 0.85) + 0.25 * cos(p3),
            cos(p1) * sin(p2)
          );
          float driftAmp = 0.22 + luma * 0.34 + aSeed.z * 0.24;
          pos += drift * driftAmp;

          // 3. Mouse fluid vortex swirl scattering bokeh dust around the pointer!
          vec2 mouseW = uMouse * vec2(6.6, 3.8);
          vec2 toM = pos.xy - mouseW;
          float dM = length(toM);
          float swirl = exp(-dM * dM * 0.22);
          vec2 dirM = toM / max(dM, 0.08);
          vec2 tangM = vec2(-dirM.y, dirM.x);
          pos.xy += (dirM * 0.65 + tangM * 0.95) * swirl * (0.4 + aSeed.y * 0.9);
          pos.z += swirl * 0.85;

          // 4. Reel-switch kinetic radial dispersion wave!
          float radDist = max(length(pos.xy), 0.15);
          vec2 radDir = pos.xy / radDist;
          pos.xy += radDir * uSwitchPulse * (1.2 + aSeed.x * 2.1);
          pos.z += uSwitchPulse * (aSeed.z - 0.4) * 3.6;

          // 5. Optical shutter parting cleanly left/right as camera glides into Chapter 6
          float side = pos.x >= 0.0 ? 1.0 : -1.0;
          pos.x += side * uShutter * (3.8 + (1.0 - min(abs(pos.x) / 6.5, 1.0)) * 2.4);

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mv;
          float depth = max(-mv.z, 1.4);

          // Fine painterly cinema-grain sizing (mostly crisp 1.5..5.5px sand/stipple + select 9..13px bokeh orbs!)
          float bokehScale = mix(0.45, 1.45, clamp(luma * 1.05, 0.0, 1.0));
          gl_PointSize = clamp(aSize * bokehScale * (14.5 / depth), 1.2, 13.5);

          // Rich dark-charcoal/espresso shadow grain in dark zones + deep saturated oil-cinema color in lit zones
          vCol = mix(vec3(0.022, 0.028, 0.036), fCol * 0.94, smoothstep(0.08, 0.58, luma));
          vLuma = luma;
          // Carve subtle breathing clearance right around central aperture so the dark crystal rim pops!
          float coreClear = mix(0.52, 1.0, smoothstep(0.55, 2.25, length(pos.xy - vec2(0.0, -0.2))));
          float edgeFade = smoothstep(8.2, 2.0, length(pos.xy * vec2(0.84, 1.15)));
          vAlpha = edgeFade * coreClear * mix(0.28, 0.88, smoothstep(0.06, 0.66, luma)) * (1.0 - uShutter * 0.45);
          vSeed = aSeed.x;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vCol;
        varying float vLuma;
        varying float vAlpha;
        varying float vSeed;

        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float d = length(q);
          if (d > 0.5) discard;

          // Authentic cinema lens bokeh profile: crisp circular disk with subtle darker painter's rim!
          float disk = smoothstep(0.5, 0.32, d);
          float lensRing = smoothstep(0.26, 0.4, d) * smoothstep(0.5, 0.4, d);
          float hotCore = smoothstep(0.2, 0.0, d) * smoothstep(0.75, 1.45, vLuma);

          vec3 col = vCol * (0.76 + 0.34 * lensRing) + vec3(0.28, 0.26, 0.22) * hotCore;
          float alpha = disk * vAlpha * (0.65 + 0.35 * vSeed);
          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(1.5)), alpha);
        }
      `,
      uniforms: {
        tField: { value: this.activeFieldTex },
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2() },
        uSwitchPulse: { value: 0 },
        uShutter: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const stipplePoints = new THREE.Points(stippleGeo, this.stippleMat);
    stipplePoints.renderOrder = 10;
    this.scene.add(stipplePoints);

    // Pass 3B: 2,800 Selective Incandescent Bokeh Sparks (ONLY activates in hottest isolated film peaks!)
    const sparkCount = 2800;
    const sparkGeo = this.buildFieldParticleGeometry(sparkCount, false);
    this.sparkMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec2 aHomeUv;
        attribute vec3 aSeed;
        attribute float aSize;

        uniform sampler2D tField;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uSwitchPulse;
        uniform float uShutter;

        varying vec3 vCol;
        varying float vAlpha;

        void main() {
          vec3 pos = position;
          vec3 fCol = texture2D(tField, aHomeUv).rgb;
          float luma = dot(fCol, vec3(0.299, 0.587, 0.114));

          // Strict high-luminance threshold so sparks stay jewel-like & NEVER blow out center to white!
          float sparkGate = smoothstep(0.54, 1.15, luma);
          pos.z += pow(max(luma, 1e-4), 1.45) * 4.2 - 0.6;

          float p1 = pos.y * 0.78 + uTime * 0.68 + aSeed.x * 6.2831;
          float p2 = pos.x * 0.62 - uTime * 0.54 + aSeed.y * 6.2831;
          pos.xy += vec2(sin(p1), cos(p2)) * (0.28 + aSeed.z * 0.38);

          // Cursor vortex kick
          vec2 mouseW = uMouse * vec2(6.6, 3.8);
          vec2 toM = pos.xy - mouseW;
          float dM = length(toM);
          float swirl = exp(-dM * dM * 0.2);
          pos.xy += (toM / max(dM, 0.1)) * swirl * 0.95;

          // Reel-switch dispersion shockwave
          float radDist = max(length(pos.xy), 0.15);
          pos.xy += (pos.xy / radDist) * uSwitchPulse * (1.8 + aSeed.y * 2.5);
          pos.z += uSwitchPulse * 2.2 * aSeed.x;

          float side = pos.x >= 0.0 ? 1.0 : -1.0;
          pos.x += side * uShutter * 4.8;

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mv;
          float depth = max(-mv.z, 1.4);

          float twinkle = 0.48 + 0.52 * sin(uTime * 3.4 + aSeed.y * 30.0);
          gl_PointSize = clamp(aSize * sparkGate * (16.5 / depth), 0.0, 12.0);
          vCol = fCol * 1.08 + vec3(0.2, 0.18, 0.16) * pow(max(sparkGate, 1e-4), 2.2);
          vAlpha = sparkGate * twinkle * 0.62 * (1.0 - uShutter * 0.65);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          if (vAlpha < 0.01) discard;
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.1, d);
          float core = smoothstep(0.18, 0.0, d);
          vec3 col = vCol * soft + vec3(0.45, 0.44, 0.42) * core;
          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(1.8)), soft * vAlpha * 0.72);
        }
      `,
      uniforms: {
        tField: { value: this.activeFieldTex },
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2() },
        uSwitchPulse: { value: 0 },
        uShutter: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sparkPoints = new THREE.Points(sparkGeo, this.sparkMat);
    sparkPoints.renderOrder = 20;
    this.scene.add(sparkPoints);

    // -------------------------------------------------------------------------
    // LAYER 4: Live-Field IBL Refracting Crystal Aperture, Sweeping Ribbons & Flanking Louvers!
    // Samples `tField` directly along refracted/reflected normals -> 100% real-time light sync!
    // -------------------------------------------------------------------------
    this.iblGlassMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        varying vec4 vClipPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          vClipPos = projectionMatrix * viewMatrix * wp;
          gl_Position = vClipPos;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vNormal;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        varying vec4 vClipPos;

        uniform sampler2D tField;
        uniform float uTime;
        uniform float uRimBoost;
        uniform float uOpacity;

        ${GLSL_OPTICS}

        void main() {
          vec2 screenUv = (vClipPos.xy / max(vClipPos.w, 1e-4)) * 0.5 + 0.5;
          vec3 N = normalize(vNormal);
          vec3 VN = normalize(vViewNormal);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 0.9999);
          float oneMinus = max(1.0 - ndotv, 1e-4);
          float fres = pow(oneMinus, 3.0);
          float rimSharp = pow(oneMinus, 6.0);

          // Real-time Live-Field IBL Refraction (deep smoked obsidian glass + blazing grazing bevel rims!)
          vec2 refrVec = VN.xy * 0.12;
          vec3 refr = vec3(
            texture2D(tField, clamp(screenUv - refrVec * 1.32, 0.01, 0.99)).r,
            texture2D(tField, clamp(screenUv - refrVec, 0.01, 0.99)).g,
            texture2D(tField, clamp(screenUv - refrVec * 0.68, 0.01, 0.99)).b
          );

          vec2 reflUv = clamp(screenUv + VN.xy * 0.24, 0.01, 0.99);
          vec3 envRefl = texture2D(tField, reflUv).rgb;
          vec3 centerKey = texture2D(tField, vec2(0.5, 0.5)).rgb;
          vec3 rimLightCol = max(envRefl, centerKey * 0.82);

          vec3 L1 = normalize(vec3(-0.65, 0.72, 0.82));
          vec3 L2 = normalize(vec3(0.75, -0.48, 0.62));
          float spec1 = pow(max(dot(N, normalize(L1 + V)), 1e-4), 72.0);
          float spec2 = pow(max(dot(N, normalize(L2 + V)), 1e-4), 34.0);

          vec3 irid = thinFilmPalette(ndotv * 1.4 + vWorldPos.y * 0.14, uTime * 0.05);

          // Sculptural deep-smoked obsidian crystal body so the aperture & louvers have luxury dark mass + blazing live-field rim!
          vec3 col = vec3(0.008, 0.011, 0.018) + refr * 0.34;
          col += rimLightCol * (fres * 1.35 + rimSharp * 2.4) * uRimBoost;
          col += mix(rimLightCol, irid, 0.28) * fres * 0.42;
          col += (vec3(0.95, 0.97, 1.0) + rimLightCol * 0.85) * (spec1 * 1.05 + spec2 * 0.42);

          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.8)), uOpacity);
        }
      `,
      uniforms: {
        tField: { value: this.activeFieldTex },
        uTime: { value: 0 },
        uRimBoost: { value: 1.0 },
        uOpacity: { value: 0.94 },
      },
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

    // Central Beveled Hollow Hexagonal Crystal Aperture Ring (KJW Labs original motif!)
    const ringGeo = createHexBevelFrameGeometry(1.16, 0.84, 0.28);
    const ringMesh = new THREE.Mesh(ringGeo, this.iblGlassMat);
    const ringEdges = createPrismEdgeMesh(ringGeo, '#fff6e6', 0.55);
    this.apertureGroup.add(ringMesh, ringEdges);

    // Inner Recessed Architectural Faceted Prism Core (rotates smoothly inside the hexagonal aperture!)
    this.coreFacetMat = this.iblGlassMat.clone();
    this.coreFacetMat.uniforms = {
      tField: { value: this.activeFieldTex },
      uTime: { value: 0 },
      uRimBoost: { value: 1.35 },
      uOpacity: { value: 0.96 },
    };
    const innerHexRing = createHexBevelFrameGeometry(0.54, 0.34, 0.18);
    const innerMesh = new THREE.Mesh(innerHexRing, this.coreFacetMat);
    const innerDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), this.coreFacetMat);
    innerDiamond.scale.set(0.92, 1.25, 0.92);
    const innerEdges = createPrismEdgeMesh(innerHexRing, '#ffffff', 0.48);
    this.innerCoreGroup.add(innerMesh, innerDiamond, innerEdges);
    this.apertureGroup.add(this.innerCoreGroup);

    // Two Sweeping Intersecting Parabolic Glass Light Ribbons suspending the crystal aperture!
    const ribbonPaths = [
      [
        new THREE.Vector3(-0.78, -0.45, 0.02),
        new THREE.Vector3(-0.92, 0.55, 0.08),
        new THREE.Vector3(-0.32, 1.55, 0.14),
        new THREE.Vector3(0.42, 2.75, 0.06),
        new THREE.Vector3(1.15, 4.4, -0.1),
      ],
      [
        new THREE.Vector3(0.78, -0.45, -0.02),
        new THREE.Vector3(0.92, 0.55, -0.08),
        new THREE.Vector3(0.32, 1.55, -0.14),
        new THREE.Vector3(-0.42, 2.75, -0.06),
        new THREE.Vector3(-1.15, 4.4, 0.1),
      ],
    ];
    ribbonPaths.forEach((pts) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.024, 8, false);
      const tube = new THREE.Mesh(tubeGeo, this.iblGlassMat);
      this.ribbonGroup.add(tube);
    });
    this.apertureGroup.add(this.ribbonGroup);
    this.apertureGroup.position.set(0, -0.22, 0.65);
    this.apertureGroup.renderOrder = 30;
    this.scene.add(this.apertureGroup);

    // 14 Flanking Cathedral Glass Louver Blades (7 left wing, 7 right wing) — refracting `tField` live!
    const bladeSideCount = 7;
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side = sideIdx === 0 ? -1 : 1;
      for (let i = 0; i < bladeSideCount; i++) {
        const u = i / (bladeSideCount - 1); // 0 = inner flank, 1 = outer edge
        const baseX = side * (3.85 + u * 2.55);
        const normX = baseX / 6.4;
        const bladeH = 2.6 + Math.cos(u * Math.PI * 0.45) * 2.1 + Math.sin(i * 1.4) * 0.25;
        const geo = new THREE.BoxGeometry(0.24, bladeH, 0.07);
        const mesh = new THREE.Mesh(geo, this.iblGlassMat);

        const edgeMat = new THREE.LineBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.26,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const edges = createPrismEdgeMesh(geo, '#ffffff', 0.26);
        edges.material = edgeMat;

        const group = new THREE.Group();
        const baseZ = -0.35 + u * 0.72;
        group.position.set(baseX, 0.05, baseZ);
        group.add(mesh, edges);
        group.renderOrder = 25;
        this.scene.add(group);

        this.blades.push({
          group,
          edgeMat,
          baseX,
          baseZ,
          normX,
          side,
          currentRotY: 0,
        });
      }
    }

    // -------------------------------------------------------------------------
    // LAYER 5: 6 Floating Obsidian Micro-Prism Parallax Silhouettes (Live-Field Rim Lit!)
    // -------------------------------------------------------------------------
    this.shardMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec4 vClipPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          vClipPos = projectionMatrix * viewMatrix * wp;
          gl_Position = vClipPos;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec4 vClipPos;
        uniform sampler2D tField;
        void main() {
          vec2 suv = clamp((vClipPos.xy / max(vClipPos.w, 1e-4)) * 0.5 + 0.5, 0.01, 0.99);
          vec3 env = texture2D(tField, suv).rgb;
          float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 0.9999);
          float rim = pow(max(1.0 - ndotv, 1e-4), 2.8);
          vec3 col = vec3(0.012, 0.016, 0.024) + (env * 1.45 + vec3(0.28)) * rim;
          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.4)), 0.95);
        }
      `,
      uniforms: {
        tField: { value: this.activeFieldTex },
      },
      transparent: true,
    });

    const shardConfigs = [
      { pos: new THREE.Vector3(2.45, 2.35, 1.8), sc: 0.42, sp: 0.62, ph: 0.3 },
      { pos: new THREE.Vector3(-2.85, -2.15, 2.1), sc: 0.34, sp: 0.55, ph: 1.7 },
      { pos: new THREE.Vector3(-3.35, 1.85, -0.6), sc: 0.28, sp: 0.48, ph: 3.1 },
      { pos: new THREE.Vector3(3.15, -1.65, 1.2), sc: 0.3, sp: 0.7, ph: 4.5 },
      { pos: new THREE.Vector3(1.65, -2.55, -0.8), sc: 0.24, sp: 0.52, ph: 2.2 },
      { pos: new THREE.Vector3(-1.95, 2.65, 0.9), sc: 0.26, sp: 0.66, ph: 5.4 },
    ];
    const shardGeo = new THREE.OctahedronGeometry(0.45, 0);
    shardGeo.scale(0.65, 1.45, 0.65);
    const trailGeo = new THREE.CylinderGeometry(0.004, 0.001, 2.1, 4);
    const trailMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    shardConfigs.forEach((cfg) => {
      const g = new THREE.Group();
      const sMesh = new THREE.Mesh(shardGeo, this.shardMat);
      const tMesh = new THREE.Mesh(trailGeo, trailMat);
      tMesh.position.y = -1.25;
      g.add(sMesh, tMesh);
      g.scale.setScalar(cfg.sc);
      g.position.copy(cfg.pos);
      g.renderOrder = 32;
      this.scene.add(g);
      this.shards.push({ group: g, basePos: cfg.pos.clone(), speed: cfg.sp, phase: cfg.ph });
    });
  }

  /**
   * Builds a rich 16:9 home-UV particle distribution for sampling the live optical field FBO / VideoTexture.
   */
  private buildFieldParticleGeometry(count: number, focusCore: boolean): THREE.BufferGeometry {
    const positions = new Float32Array(count * 3);
    const homeUvs = new Float32Array(count * 2);
    const seeds = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Blend uniform cinema grid coverage + denser organic radial clustering around focal core
      const cluster = focusCore ? Math.random() < 0.72 : Math.random() < 0.45;
      let u: number;
      let v: number;
      if (cluster) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.pow(Math.random(), 0.72) * 0.48;
        u = 0.5 + Math.cos(ang) * rad;
        v = 0.5 + Math.sin(ang) * rad * 1.05;
      } else {
        u = Math.random();
        v = Math.random();
      }
      u = Math.max(0.01, Math.min(0.99, u));
      v = Math.max(0.01, Math.min(0.99, v));

      const x = (u - 0.5) * 14.4;
      const y = (v - 0.5) * 8.2;
      const z = (Math.random() - 0.5) * 2.4 - 0.6;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      homeUvs[i * 2] = u;
      homeUvs[i * 2 + 1] = v;

      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = Math.random();
      seeds[i * 3 + 2] = Math.random();

      // Varied bokeh disc radii (mostly delicate stipple dust + select dramatic foreground bokeh orbs!)
      sizes[i] = focusCore
        ? 0.75 + Math.pow(Math.random(), 2.4) * 3.8
        : 0.65 + Math.pow(Math.random(), 2.8) * 3.4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aHomeUv', new THREE.BufferAttribute(homeUvs, 2));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return geo;
  }

  /**
   * Optional future hook: bind any local HTMLVideoElement (MP4/WebM) directly into the 5-layer pipeline!
   * Passing `null` reverts seamlessly back to the built-in GPU procedural Live Optical Field Reels.
   */
  public setVideoSource(video: HTMLVideoElement | null): void {
    if (this.videoTexture) {
      this.videoTexture.dispose();
      this.videoTexture = null;
    }
    if (video) {
      this.videoTexture = new THREE.VideoTexture(video);
      this.videoTexture.minFilter = THREE.LinearFilter;
      this.videoTexture.magFilter = THREE.LinearFilter;
      this.activeFieldTex = this.videoTexture;
    } else {
      this.activeFieldTex = this.fieldRT.texture;
    }
    this.syncFieldTextureUniforms();
  }

  private syncFieldTextureUniforms(): void {
    this.ambientFogMat.uniforms.tField.value = this.activeFieldTex;
    this.godRayMat.uniforms.tField.value = this.activeFieldTex;
    this.stippleMat.uniforms.tField.value = this.activeFieldTex;
    this.sparkMat.uniforms.tField.value = this.activeFieldTex;
    this.iblGlassMat.uniforms.tField.value = this.activeFieldTex;
    this.coreFacetMat.uniforms.tField.value = this.activeFieldTex;
    this.shardMat.uniforms.tField.value = this.activeFieldTex;
  }

  public setReel(index: number, manual = true): void {
    const nextIdx = ((index % OPTICAL_REELS.length) + OPTICAL_REELS.length) % OPTICAL_REELS.length;
    if (nextIdx === this.reelToIndex && this.reelBlend > 0.85) {
      if (manual) this.autoElapsed = 0;
      return;
    }
    this.reelFromIndex = this.reelToIndex;
    this.reelToIndex = nextIdx;
    this.reelBlend = 0.0;
    this.switchPulse = 1.0; // triggers radial bokeh particle shockwave!
    this.autoElapsed = 0.0;

    this.fieldGenMat.uniforms.uReelFrom.value = this.reelFromIndex;
    this.fieldGenMat.uniforms.uReelTo.value = this.reelToIndex;
    this.fieldGenMat.uniforms.uTextFrom.value = this.telemetryTexs[this.reelFromIndex];
    this.fieldGenMat.uniforms.uTextTo.value = this.telemetryTexs[this.reelToIndex];
    this.targetAccent.set(OPTICAL_REELS[nextIdx].accent);
  }

  public stepReel(delta: number): void {
    this.setReel(this.reelToIndex + delta, true);
  }

  public toggleAutoCycle(): boolean {
    this.autoCycle = !this.autoCycle;
    return this.autoCycle;
  }

  public getReelState(): OpticalReelState {
    return {
      index: this.reelToIndex,
      reel: OPTICAL_REELS[this.reelToIndex],
      autoProgress: Math.min(1, this.autoElapsed / this.autoDuration),
      autoCycle: this.autoCycle,
    };
  }

  public update(ctx: FrameContext): void {
    const t = ctx.time;
    const p = ctx.chapterProgress;

    // 1. Advance Reel Crossfade, Dispersion Shockwave & Auto-Cycle Timer
    if (this.reelBlend < 1.0) {
      this.reelBlend = Math.min(1.0, this.reelBlend + ctx.dt * 1.85);
    }
    this.switchPulse = Math.max(0.0, this.switchPulse - ctx.dt * 2.1);
    const pulseEase = this.switchPulse * this.switchPulse;

    if (this.autoCycle && !this.videoTexture && p >= -0.05 && p < 0.72) {
      this.autoElapsed += ctx.dt;
      if (this.autoElapsed >= this.autoDuration) {
        this.setReel(this.reelToIndex + 1, false);
      }
    }

    this.currentAccent.lerp(this.targetAccent, Math.min(1, ctx.dt * 3.8));
    this.accentColor.copy(this.currentAccent);

    // 2. Optical Shutter Parting toward Chapter 6 (p: 0.66 -> 1.0)
    const shutter = THREE.MathUtils.smoothstep(p, 0.66, 1.0);
    const shutterEase = shutter * shutter * (3 - 2 * shutter);

    // Update Offscreen Field Generator Uniforms
    this.fieldGenMat.uniforms.uTime.value = t;
    this.fieldGenMat.uniforms.uReelBlend.value = this.reelBlend;
    this.fieldGenMat.uniforms.uMouse.value.copy(ctx.mouse);

    // Update Ambient Fog, God Rays & 24,000 Bokeh Particle Uniforms
    this.ambientFogMat.uniforms.uTime.value = t;
    this.ambientFogMat.uniforms.uShutter.value = shutterEase;
    this.godRayMat.uniforms.uShutter.value = shutterEase;

    this.stippleMat.uniforms.uTime.value = t;
    this.stippleMat.uniforms.uMouse.value.copy(ctx.mouse);
    this.stippleMat.uniforms.uSwitchPulse.value = pulseEase;
    this.stippleMat.uniforms.uShutter.value = shutterEase;

    this.sparkMat.uniforms.uTime.value = t;
    this.sparkMat.uniforms.uMouse.value.copy(ctx.mouse);
    this.sparkMat.uniforms.uSwitchPulse.value = pulseEase;
    this.sparkMat.uniforms.uShutter.value = shutterEase;

    this.iblGlassMat.uniforms.uTime.value = t;
    this.coreFacetMat.uniforms.uTime.value = t;

    // 3. Sculptural Central Crystal Aperture Rotation & Depth Glide
    // Smooth scroll-linked sculptural rotation (including dramatic edge-on light flash as shutter opens!)
    const scrollTurn = THREE.MathUtils.smoothstep(p, 0.08, 0.85) * Math.PI;
    this.apertureGroup.rotation.y =
      scrollTurn + Math.sin(t * 0.42) * 0.14 + ctx.mouse.x * 0.36 + pulseEase * 0.65;
    this.apertureGroup.rotation.x = Math.cos(t * 0.34) * 0.06 - ctx.mouse.y * 0.22;
    this.apertureGroup.position.set(
      ctx.mouse.x * 0.28,
      -0.2 + Math.sin(t * 0.55) * 0.08 - shutterEase * 0.15,
      0.65 + shutterEase * 2.2
    );
    this.apertureGroup.scale.setScalar(1.0 + shutterEase * 0.65 + pulseEase * 0.08);
    this.iblGlassMat.uniforms.uOpacity.value = 0.94 * (1.0 - shutterEase * 0.72);
    this.coreFacetMat.uniforms.uOpacity.value = 0.96 * (1.0 - shutterEase * 0.78);

    this.innerCoreGroup.rotation.z = -t * 0.35 + scrollTurn * 0.5;
    this.innerCoreGroup.rotation.y = t * 0.48;

    // 4. Flanking Cathedral Glass Louver Wings (ripple to mouse + part wide open into Ch6!)
    const rotSmooth = Math.min(1, ctx.dt * 6.5);
    for (let i = 0; i < this.blades.length; i++) {
      const b = this.blades[i];
      const distCursor = Math.abs(b.normX - ctx.mouse.x * 1.05);
      const cursorWave = Math.exp(-distCursor * distCursor * 5.0);
      const ambientWave = Math.sin(b.normX * 3.8 - t * 0.9) * 0.16;

      const targetRotY =
        b.normX * 0.38 + ambientWave + (ctx.mouse.x - b.normX) * cursorWave * 0.85 + b.side * shutterEase * 0.95;
      b.currentRotY += (targetRotY - b.currentRotY) * rotSmooth;
      b.group.rotation.y = b.currentRotY;

      const partX = b.side * shutterEase * 3.6;
      b.group.position.set(
        b.baseX + partX,
        0.05 + Math.sin(t * 0.65 + i * 0.5) * 0.05,
        b.baseZ + cursorWave * 0.38 + shutterEase * 1.1
      );
      b.edgeMat.color.copy(this.currentAccent);
      b.edgeMat.opacity = (0.18 + cursorWave * 0.45) * (1.0 - shutterEase * 0.5);
    }

    // 5. Floating Obsidian Micro-Prism Parallax Silhouettes
    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      const side = s.basePos.x >= 0 ? 1 : -1;
      s.group.position.set(
        s.basePos.x + ctx.mouse.x * (0.4 + (i % 3) * 0.18) + side * shutterEase * 3.8,
        s.basePos.y + Math.sin(t * s.speed + s.phase) * 0.24 - ctx.mouse.y * 0.22,
        s.basePos.z + Math.cos(t * s.speed * 0.7 + s.phase) * 0.18
      );
      s.group.rotation.y = t * (0.4 + (i % 2) * 0.3) + s.phase;
      s.group.rotation.z = Math.sin(t * 0.5 + s.phase) * 0.14;
    }

    // 6. Camera Parallax & Forward Glide into Chapter 6's Hexagonal Tunnel
    const aspectPull = Math.max(1.0, 1.52 / Math.max(ctx.aspect, 0.68));
    this.camera.position.x = ctx.mouse.x * 0.52;
    this.camera.position.y = ctx.mouse.y * 0.24;
    this.camera.position.z = THREE.MathUtils.lerp(10.6, 7.2, shutterEase) * aspectPull;
    this.camera.lookAt(0, -0.05, 0);
  }

  public override render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    // Pass 1: Render live procedural Optical Field Reel into offscreen 512x288 FBO (unless external MP4 bound)
    if (!this.videoTexture) {
      renderer.setRenderTarget(this.fieldRT);
      renderer.clear();
      renderer.render(this.fieldScene, this.fieldCamera);
    }

    // Pass 2: Render all 5 synchronized layers into active chapter FBO
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
  }

  public override prewarm(renderer: THREE.WebGLRenderer): void {
    renderer.compile(this.fieldScene, this.fieldCamera);
    renderer.setRenderTarget(this.fieldRT);
    renderer.clear();
    renderer.render(this.fieldScene, this.fieldCamera);
    renderer.setRenderTarget(null);
    super.prewarm(renderer);
  }

  public override dispose(): void {
    this.fieldRT.dispose();
    if (this.videoTexture) this.videoTexture.dispose();
    this.telemetryTexs.forEach((tex) => tex.dispose());
    super.dispose();
  }
}
