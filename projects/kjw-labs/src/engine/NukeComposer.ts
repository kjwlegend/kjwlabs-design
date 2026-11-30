import * as THREE from 'three';
import { FULLSCREEN_VS, GLSL_NOISE, GLSL_OPTICS } from '../shaders/common';

const TRAIL_LEN = 16;

/**
 * Multi-Scene FBO Compositor + Pure Optical Light Post-Processing Pipeline.
 *
 * V3 Optical Cursor Upgrade (Zero ink/smoke fluid smudges!):
 * - Real-time 16-node velocity-aware Photonic Light Trail (`uTrail[16]`) rendered directly
 *   as a silky tapered luminous optical ribbon + delicate anamorphic micro-flare + subtle
 *   convex crystal-lens refraction right under the moving photon head
 * - Smooth Quintic Spatial Optical-Glide Scene Transitions
 * - Kawase Multi-Pass Bloom + Anamorphic Horizontal Lens Streak + ACES Filmic Tone Mapping
 */
export class NukeComposer {
  public readonly sceneRT_A: THREE.WebGLRenderTarget;
  public readonly sceneRT_B: THREE.WebGLRenderTarget;
  private readonly transitionRT: THREE.WebGLRenderTarget;
  private readonly bloomRT_1: THREE.WebGLRenderTarget;
  private readonly bloomRT_2: THREE.WebGLRenderTarget;
  private readonly bloomRT_3: THREE.WebGLRenderTarget;
  private readonly streakRT_A: THREE.WebGLRenderTarget;
  private readonly streakRT_B: THREE.WebGLRenderTarget;

  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quadMesh: THREE.Mesh;

  private readonly transitionMat: THREE.ShaderMaterial;
  private readonly brightMat: THREE.ShaderMaterial;
  private readonly blurMat: THREE.ShaderMaterial;
  private readonly streakMat: THREE.ShaderMaterial;
  private readonly finalMat: THREE.ShaderMaterial;

  // Zero-GC 16-node luminous photonic cursor trail buffer (x, y in [0..1] UV, energy, unused)
  private readonly trailPoints: THREE.Vector4[] = [];
  private cursorEnergy = 0;

  constructor(width: number, height: number) {
    for (let i = 0; i < TRAIL_LEN; i++) {
      this.trailPoints.push(new THREE.Vector4(0.5, 0.5, 0.0, 0.0));
    }

    const rtOpts: THREE.RenderTargetOptions = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    };
    const postOpts: THREE.RenderTargetOptions = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };

    this.sceneRT_A = new THREE.WebGLRenderTarget(width, height, rtOpts);
    this.sceneRT_B = new THREE.WebGLRenderTarget(width, height, rtOpts);
    this.transitionRT = new THREE.WebGLRenderTarget(width, height, postOpts);

    this.bloomRT_1 = new THREE.WebGLRenderTarget(Math.max(2, width >> 1), Math.max(2, height >> 1), postOpts);
    this.bloomRT_2 = new THREE.WebGLRenderTarget(Math.max(2, width >> 2), Math.max(2, height >> 2), postOpts);
    this.bloomRT_3 = new THREE.WebGLRenderTarget(Math.max(2, width >> 3), Math.max(2, height >> 3), postOpts);
    this.streakRT_A = new THREE.WebGLRenderTarget(Math.max(2, width >> 2), Math.max(2, height >> 2), postOpts);
    this.streakRT_B = new THREE.WebGLRenderTarget(Math.max(2, width >> 2), Math.max(2, height >> 2), postOpts);

    // 1. Spatial Domain Masking Transition Shader (gives every chapter its own sovereign 3D territory!)
    // Modes:
    //   0 = Hexagonal Optical Portal (Ch1 -> Ch2: expanding hex aperture as you dive through the prism)
    //   1 = Diagonal Spatial Curtain Up-Right (Ch2 -> Ch3, Ch4 -> Ch5: crisp tilted noise-feathered boundary)
    //   2 = Counter-Diagonal Spatial Curtain (Ch3 -> Ch4: clean tilted cut slicing cards over Compute Core)
    //   3 = Center-Slit Optical Shutter (Ch5 -> Ch6: parting vertical slit matching Ch5's glass louvers!)
    this.transitionMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tFrom;
        uniform sampler2D tTo;
        uniform float uMix;
        uniform float uTime;
        uniform float uAspect;
        uniform int uMode;
        uniform vec3 uEdgeColor;

        ${GLSL_NOISE}

        // Exact regular point-top hexagon SDF in aspect-corrected centered space
        float sdHexagon(vec2 p, float r) {
          const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
          p = abs(p.yx);
          p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
          p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
          return length(p) * sign(p.y);
        }

        void main() {
          float m = clamp(uMix, 0.0, 1.0);
          float bell = sin(m * 3.14159265);
          vec2 c = vUv - 0.5;
          vec2 pAsp = vec2(c.x * uAspect, c.y);

          // Fine high-frequency frosted-glass / optical-film grain along the cut (never wavy/blobby!)
          float fine1 = snoise(vec3(vUv * vec2(26.0, 32.0), uTime * 0.14));
          float fine2 = snoise(vec3(vUv * vec2(74.0, 92.0), uTime * 0.22));
          float frost = (fine1 * 0.55 + fine2 * 0.45) * 0.0085 * bell;

          float signedDist = 0.0;
          float feather = 0.014;

          if (uMode == 0) {
            // Mode 0: Crisp Hexagonal Optical Portal expanding radially from center of Ch1's hex tunnel
            float radius = mix(-0.08, max(uAspect, 1.0) * 1.12, pow(m, 0.9));
            signedDist = sdHexagon(pAsp, radius) + frost * 0.7;
            feather = 0.024;
          } else if (uMode == 3) {
            // Mode 3: Razor-Straight Center-Slit Vertical Optical Shutter matching Ch5's parting glass louvers
            float halfOpen = mix(-0.03, 0.56, m);
            signedDist = abs(vUv.x - 0.5) - halfOpen + frost * 0.3;
            feather = 0.012;
          } else {
            // Mode 1 & 2: Clean Architectural Tilted Diagonal Spatial Domain Cut rising bottom -> top!
            // Mode 2 (+0.18) rises gently from lower-left to upper-right, cleanly slicing final Research
            // cards above while revealing Chapter 4's Interferometer solidly underneath (zero ghosting!).
            float tilt = uMode == 2 ? 0.18 : -0.15;
            float lineY = mix(-0.22, 1.22, m) + (vUv.x - 0.5) * tilt + frost;
            // signedDist < 0 means BELOW the rising spatial plane -> reveal incoming Chapter B
            signedDist = vUv.y - lineY;
            feather = 0.011 + 0.007 * bell;
          }

          // Sovereign territory mask (0 = pure From, 1 = pure To; zero muddy full-screen crossfade!)
          float mask = 1.0 - smoothstep(-feather, feather, signedDist);

          // Ultra-delicate frosted micro-refraction strictly along the physical cut edge
          float edgeBand = exp(-pow(signedDist / max(feather * 1.35, 0.006), 2.0)) * bell;
          vec2 refractShift = vec2(fine2, fine1) * 0.0055 * edgeBand;

          vec2 uvFrom = clamp(vUv + refractShift, 0.001, 0.999);
          vec2 uvTo   = clamp(vUv - refractShift, 0.001, 0.999);

          float edgeCA = 0.0022 * edgeBand;
          vec3 colFrom = vec3(
            texture2D(tFrom, clamp(uvFrom + vec2(edgeCA, 0.0), 0.001, 0.999)).r,
            texture2D(tFrom, uvFrom).g,
            texture2D(tFrom, clamp(uvFrom - vec2(edgeCA, 0.0), 0.001, 0.999)).b
          );
          vec3 colTo = vec3(
            texture2D(tTo, clamp(uvTo - vec2(edgeCA, 0.0), 0.001, 0.999)).r,
            texture2D(tTo, uvTo).g,
            texture2D(tTo, clamp(uvTo + vec2(edgeCA, 0.0), 0.001, 0.999)).b
          );

          vec3 col = mix(colFrom, colTo, mask);
          // Subtle physical plane shadow bevel + sub-bloom whisper glint (NO glowing neon beam!)
          col *= 1.0 - edgeBand * 0.16;
          float hairline = exp(-pow(signedDist / 0.0032, 2.0)) * bell;
          col += uEdgeColor * (hairline * 0.08);

          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        }
      `,
      uniforms: {
        tFrom: { value: null },
        tTo: { value: null },
        uMix: { value: 0 },
        uTime: { value: 0 },
        uAspect: { value: width / Math.max(height, 1) },
        uMode: { value: 1 },
        uEdgeColor: { value: new THREE.Color('#50e3c2') },
      },
      depthTest: false,
      depthWrite: false,
    });

    // 2. Luminosity prefilter
    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        uniform float uThreshold;
        void main() {
          vec3 c = clamp(texture2D(tDiffuse, vUv).rgb, vec3(0.0), vec3(5.0));
          float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float soft = smoothstep(uThreshold - 0.12, uThreshold + 0.38, luma);
          gl_FragColor = vec4(c * soft, 1.0);
        }
      `,
      uniforms: {
        tDiffuse: { value: null },
        uThreshold: { value: 0.62 },
      },
      depthTest: false,
      depthWrite: false,
    });

    // 3. Kawase Blur
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        uniform vec2 uOffset;
        void main() {
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.25;
          sum += texture2D(tDiffuse, vUv + vec2( uOffset.x,  uOffset.y)).rgb * 0.1875;
          sum += texture2D(tDiffuse, vUv + vec2(-uOffset.x,  uOffset.y)).rgb * 0.1875;
          sum += texture2D(tDiffuse, vUv + vec2( uOffset.x, -uOffset.y)).rgb * 0.1875;
          sum += texture2D(tDiffuse, vUv + vec2(-uOffset.x, -uOffset.y)).rgb * 0.1875;
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
      uniforms: {
        tDiffuse: { value: null },
        uOffset: { value: new THREE.Vector2(0.004, 0.004) },
      },
      depthTest: false,
      depthWrite: false,
    });

    // 4. Anamorphic Horizontal Lens Streak
    this.streakMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        uniform float uStep;
        void main() {
          vec3 acc = vec3(0.0);
          float weights[5];
          weights[0] = 0.28;
          weights[1] = 0.22;
          weights[2] = 0.15;
          weights[3] = 0.09;
          weights[4] = 0.05;
          acc += texture2D(tDiffuse, vUv).rgb * weights[0];
          for (int i = 1; i < 5; i++) {
            float off = float(i) * uStep;
            acc += texture2D(tDiffuse, vUv + vec2(off, 0.0)).rgb * weights[i];
            acc += texture2D(tDiffuse, vUv - vec2(off, 0.0)).rgb * weights[i];
          }
          acc *= vec3(0.92, 0.96, 1.08);
          gl_FragColor = vec4(acc, 1.0);
        }
      `,
      uniforms: {
        tDiffuse: { value: null },
        uStep: { value: 0.015 },
      },
      depthTest: false,
      depthWrite: false,
    });

    // 5. GlobalComposite Final Shader with Pure Photonic Light Cursor & Anamorphic Optical Flare
    this.finalMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;

        uniform sampler2D tDiffuse;
        uniform sampler2D tBloom;
        uniform sampler2D tStreak;

        uniform vec4  uTrail[${TRAIL_LEN}];
        uniform float uCursorEnergy;
        uniform float uAspect;
        uniform float uTime;
        uniform float uScrollDelta;
        uniform float uCursorScale;
        uniform vec3  uUIColor;
        uniform float uUIBlend;
        uniform float uOverlayDim;

        ${GLSL_OPTICS}

        float grain(vec2 uv, float t) {
          return fract(sin(dot(uv * vec2(841.3, 521.7) + fract(t) * 19.3, vec2(12.9898, 78.233))) * 43758.5453);
        }

        // Distance from point p to line segment a->b in aspect-corrected space
        float sdSegment(vec2 p, vec2 a, vec2 b) {
          vec2 pa = p - a;
          vec2 ba = b - a;
          float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
          return length(pa - ba * h);
        }

        void main() {
          vec2 uv = vUv;
          vec2 centered = uv - 0.5;
          float r2 = dot(centered, centered);

          // Aspect-corrected coordinates for circular optical lens & photon ribbon math
          vec2 pAsp = vec2(uv.x * uAspect, uv.y);
          vec2 headUv = uTrail[0].xy;
          vec2 headAsp = vec2(headUv.x * uAspect, headUv.y);
          vec2 toCursor = pAsp - headAsp;
          float dHead = length(toCursor);

          // 1. Subtle Optical Convex Glass Micro-Lens Refraction right beneath cursor photon
          float lensMask = exp(-dHead * dHead * 110.0) * uCursorEnergy * uCursorScale;
          vec2 lensOffset = toCursor * (-0.032 * lensMask);
          vec2 refrUv = clamp(uv + lensOffset, 0.001, 0.999);

          // Zero idle center RGB smear; subtle prism edge dispersion on fast scroll or under micro-lens
          float scrollShift = min(abs(uScrollDelta) * 0.0016, 0.0034);
          float caAmount = 0.0006 * r2 + scrollShift + lensMask * 0.0045;
          vec2 caDir = centered * caAmount + normalize(toCursor + 1e-5) * (lensMask * 0.0028);

          vec3 col;
          col.r = texture2D(tDiffuse, clamp(refrUv + caDir, 0.001, 0.999)).r;
          col.g = texture2D(tDiffuse, refrUv).g;
          col.b = texture2D(tDiffuse, clamp(refrUv - caDir, 0.001, 0.999)).b;

          // Combine silky multi-pass Bloom + Anamorphic Lens Streak
          vec3 bloom = texture2D(tBloom, refrUv).rgb;
          vec3 streak = texture2D(tStreak, uv).rgb;
          col += bloom * 0.44 + streak * 0.18;

          // 2. Pure Luminous Photonic Ribbon Trail + Anamorphic Cursor Flare (replaces ink fluid!)
          if (uCursorEnergy * uCursorScale > 0.005) {
            float ribbonCore = 0.0;
            float ribbonGlow = 0.0;
            vec3 ribbonTint = vec3(0.0);

            for (int i = 0; i < ${TRAIL_LEN - 1}; i++) {
              vec4 pA = uTrail[i];
              vec4 pB = uTrail[i + 1];
              float segEnergy = max(pA.z, pB.z);
              if (segEnergy < 0.004) continue;

              vec2 aAsp = vec2(pA.x * uAspect, pA.y);
              vec2 bAsp = vec2(pB.x * uAspect, pB.y);
              float d = sdSegment(pAsp, aAsp, bAsp);

              float frac = float(i) / float(${TRAIL_LEN - 1});
              float taper = (1.0 - frac);
              // Razor-fine luminous filament core + soft spectral optical halo
              float cHit = exp(-pow(d / max(0.0014 + taper * 0.0024, 0.0008), 2.0)) * taper * segEnergy;
              float gHit = exp(-d * (22.0 + frac * 18.0)) * taper * taper * segEnergy;

              vec3 segCol = mix(vec3(0.42, 0.96, 0.88), mix(uUIColor, vec3(0.56, 0.48, 1.0), 0.5), frac);
              ribbonCore = max(ribbonCore, cHit);
              ribbonGlow += gHit * 0.14;
              ribbonTint += segCol * gHit * 0.14;
            }

            // Crisp optical photon spark + horizontal anamorphic lens flare + 4-point diamond glint
            float headCore = exp(-dHead * 75.0);
            float headAura = exp(-dHead * 14.0) * 0.28;
            float anamorphic = exp(-abs(toCursor.y) * 95.0) * exp(-abs(toCursor.x) * 8.5) * 0.52;
            float crossStar = exp(-abs(toCursor.x) * 110.0) * exp(-abs(toCursor.y) * 28.0) * 0.28;
            // Delicate refractive chromatic ring around cursor photon
            float causticRing = exp(-pow((dHead - 0.032) / 0.0055, 2.0)) * 0.22;

            float e = uCursorEnergy * uCursorScale;
            vec3 lightFx = vec3(0.95, 1.0, 0.99) * (ribbonCore * 0.85 + headCore * 0.72 * e);
            lightFx += ribbonTint * 1.15;
            lightFx += mix(uUIColor, vec3(0.45, 0.95, 0.92), 0.45) * (headAura + anamorphic + crossStar) * e;
            lightFx += mix(vec3(0.42, 0.92, 1.0), vec3(0.68, 0.56, 1.0), smoothstep(-0.04, 0.04, toCursor.x)) * causticRing * e;

            col += lightFx * uCursorScale;
          }

          // Subtle peripheral ambient color atmosphere matching active wavelength
          float edgeGlow = smoothstep(0.24, 0.82, r2);
          col += uUIColor * edgeGlow * (0.04 + uUIBlend * 0.04);

          col *= mix(1.0, 0.52, uOverlayDim);

          // Cinema vignette
          float vig = 1.0 - smoothstep(0.36, 0.88, r2) * 0.44;
          col *= vig;

          // ACES Filmic Tone Mapping + fine film grain
          col = acesToneMap(col * 1.06);
          col += (grain(uv, uTime) - 0.5) * 0.022;

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
      uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        tStreak: { value: null },
        uTrail: { value: this.trailPoints },
        uCursorEnergy: { value: 0 },
        uAspect: { value: width / Math.max(height, 1) },
        uTime: { value: 0 },
        uScrollDelta: { value: 0 },
        uCursorScale: { value: 1.0 },
        uUIColor: { value: new THREE.Color('#50e3c2') },
        uUIBlend: { value: 0.3 },
        uOverlayDim: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.finalMat);
    this.quadScene.add(this.quadMesh);
  }

  /**
   * Advances the 16-node luminous photonic cursor trail with zero heap allocations.
   */
  public updateCursorLight(uvX: number, uvY: number, speed: number, dt: number): void {
    const targetEnergy = Math.min(1.0, speed * 26.0);
    const rate = targetEnergy > this.cursorEnergy ? 14.0 : 3.6;
    this.cursorEnergy += (targetEnergy - this.cursorEnergy) * Math.min(1, dt * rate);

    // Shift trail history smoothly using exponential follow so ribbon stays silky at any FPS
    this.trailPoints[0].set(uvX, uvY, this.cursorEnergy, 0);
    const follow = 1 - Math.pow(0.54, dt * 60);
    const decay = Math.pow(0.9, dt * 60);
    for (let i = 1; i < TRAIL_LEN; i++) {
      const prev = this.trailPoints[i - 1];
      const curr = this.trailPoints[i];
      curr.x += (prev.x - curr.x) * follow;
      curr.y += (prev.y - curr.y) * follow;
      curr.z = Math.max(curr.z * decay, prev.z * 0.88);
    }
  }

  public resize(width: number, height: number): void {
    this.sceneRT_A.setSize(width, height);
    this.sceneRT_B.setSize(width, height);
    this.transitionRT.setSize(width, height);
    this.bloomRT_1.setSize(Math.max(2, width >> 1), Math.max(2, height >> 1));
    this.bloomRT_2.setSize(Math.max(2, width >> 2), Math.max(2, height >> 2));
    this.bloomRT_3.setSize(Math.max(2, width >> 3), Math.max(2, height >> 3));
    this.streakRT_A.setSize(Math.max(2, width >> 2), Math.max(2, height >> 2));
    this.streakRT_B.setSize(Math.max(2, width >> 2), Math.max(2, height >> 2));
    const aspect = width / Math.max(height, 1);
    this.transitionMat.uniforms.uAspect.value = aspect;
    this.finalMat.uniforms.uAspect.value = aspect;
  }

  private blit(renderer: THREE.WebGLRenderer, mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quadMesh.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(this.quadScene, this.quadCamera);
  }

  public compose(
    renderer: THREE.WebGLRenderer,
    params: {
      isTransitioning: boolean;
      transitionMix: number;
      transitionMode?: number;
      time: number;
      scrollDelta: number;
      cursorScale: number;
      uiColor: THREE.Color;
      uiBlend: number;
      overlayDim: number;
    }
  ): void {
    let sourceTex = this.sceneRT_A.texture;

    if (params.isTransitioning && params.transitionMix > 0.001) {
      this.transitionMat.uniforms.tFrom.value = this.sceneRT_A.texture;
      this.transitionMat.uniforms.tTo.value = this.sceneRT_B.texture;
      this.transitionMat.uniforms.uMix.value = params.transitionMix;
      this.transitionMat.uniforms.uMode.value = params.transitionMode ?? 1;
      this.transitionMat.uniforms.uEdgeColor.value.copy(params.uiColor);
      this.transitionMat.uniforms.uTime.value = params.time;
      this.blit(renderer, this.transitionMat, this.transitionRT);
      sourceTex = this.transitionRT.texture;
    }

    this.brightMat.uniforms.tDiffuse.value = sourceTex;
    this.blit(renderer, this.brightMat, this.bloomRT_1);

    this.blurMat.uniforms.tDiffuse.value = this.bloomRT_1.texture;
    this.blurMat.uniforms.uOffset.value.set(0.0036, 0.0062);
    this.blit(renderer, this.blurMat, this.bloomRT_2);

    this.blurMat.uniforms.tDiffuse.value = this.bloomRT_2.texture;
    this.blurMat.uniforms.uOffset.value.set(0.0072, 0.0115);
    this.blit(renderer, this.blurMat, this.bloomRT_3);

    this.blurMat.uniforms.tDiffuse.value = this.bloomRT_3.texture;
    this.blurMat.uniforms.uOffset.value.set(0.0052, 0.0086);
    this.blit(renderer, this.blurMat, this.bloomRT_2);

    this.streakMat.uniforms.tDiffuse.value = this.bloomRT_2.texture;
    this.streakMat.uniforms.uStep.value = 0.016;
    this.blit(renderer, this.streakMat, this.streakRT_A);

    this.streakMat.uniforms.tDiffuse.value = this.streakRT_A.texture;
    this.streakMat.uniforms.uStep.value = 0.032;
    this.blit(renderer, this.streakMat, this.streakRT_B);

    this.finalMat.uniforms.tDiffuse.value = sourceTex;
    this.finalMat.uniforms.tBloom.value = this.bloomRT_2.texture;
    this.finalMat.uniforms.tStreak.value = this.streakRT_B.texture;
    this.finalMat.uniforms.uCursorEnergy.value = this.cursorEnergy;
    this.finalMat.uniforms.uTime.value = params.time;
    this.finalMat.uniforms.uScrollDelta.value = params.scrollDelta;
    this.finalMat.uniforms.uCursorScale.value = params.cursorScale;
    this.finalMat.uniforms.uUIColor.value.copy(params.uiColor);
    this.finalMat.uniforms.uUIBlend.value = params.uiBlend;
    this.finalMat.uniforms.uOverlayDim.value = params.overlayDim;

    this.blit(renderer, this.finalMat, null);
  }

  public dispose(): void {
    this.sceneRT_A.dispose();
    this.sceneRT_B.dispose();
    this.transitionRT.dispose();
    this.bloomRT_1.dispose();
    this.bloomRT_2.dispose();
    this.bloomRT_3.dispose();
    this.streakRT_A.dispose();
    this.streakRT_B.dispose();
  }
}
