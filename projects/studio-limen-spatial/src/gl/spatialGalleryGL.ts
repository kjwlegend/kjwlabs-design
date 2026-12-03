import { RelightProfile } from '../content/projectsData';
import { clamp, easeInOutCubic, easeOutQuint, prefersReducedMotion } from '../utils/dom';

export type SlotKind =
  | 'hero'
  | 'doorway-tile'
  | 'aperture-preview'
  | 'relight-plate'
  | 'monograph-plate';

export interface HeroSlideEntry {
  id: string;
  extSrc: string;
  intSrc: string;
  alt: string;
  focalX: number;
  focalY: number;
}

export interface RegisterSlotOptions {
  id: string;
  el: HTMLElement;
  kind: SlotKind;
  extSrc: string;
  intSrc?: string;
  focalX?: number;
  focalY?: number;
  relight?: RelightProfile;
  parallaxStrength?: number;
  revealed?: boolean;
  onVeilChange?: (state: { active: boolean; interiorPct: number; slitX: number }) => void;
}

interface InternalSlot {
  id: string;
  el: HTMLElement;
  kind: SlotKind;
  extSrc: string;
  intSrc: string;
  prevExtSrc: string;
  focalX: number;
  focalY: number;
  relight: RelightProfile;
  parallaxStrength: number;

  // Reveal progress (0 = hidden, 1 = fully unveiled via timed easeOutQuint)
  revealTarget: number;
  revealCurrent: number;
  revealAnimating: boolean;
  revealStart: number;
  revealDelay: number;
  revealDuration: number;

  // Threshold Doorway Veil state
  hovered: boolean;
  veilOpenTarget: number;
  veilOpenCurrent: number;
  veilPosTarget: number;
  veilPosCurrent: number;
  veilSide: number; // -1 = interior on left of cursor, +1 = interior on right of cursor
  lastReportedPct: number;

  // Pointer micro-parallax
  ptrTargetX: number;
  ptrTargetY: number;
  ptrCurrentX: number;
  ptrCurrentY: number;

  // Aperture wipe transition (hero & preview cards)
  isWiping: boolean;
  wipeStart: number;
  wipeDuration: number;
  wipeDir: number;

  // Photo-based relighting clock [0 = 07:30, 0.5 = 12:00, 1.0 = 18:15]
  timeOfDayTarget: number;
  timeOfDayCurrent: number;

  // Hero slideshow state (if kind === 'hero')
  heroSlides?: HeroSlideEntry[];
  heroIdx?: number;
  heroTargetIdx?: number;
  heroElapsed?: number;
  heroSlideDuration?: number;
  heroCallbacks?: {
    onSlideChange?: (index: number) => void;
    onProgress?: (fraction: number) => void;
  };

  onVeilChange?: (state: { active: boolean; interiorPct: number; slitX: number }) => void;
  cleanupListeners: () => void;
}

interface PortalAnimation {
  active: boolean;
  mode: 'portal' | 'curtain';
  startTime: number;
  duration: number;
  fromRect: DOMRect;
  getToRect: () => DOMRect | null;
  targetSlotId: string;
  src: string;
  backdropFadeOut: boolean;
  resolve: () => void;
}

interface LoadedTexture {
  texture: WebGLTexture;
  width: number;
  height: number;
}

const VERT_SRC = `#version 300 es
precision highp float;

const vec2 UNIT_QUAD[4] = vec2[4](
  vec2(0.0, 0.0),
  vec2(1.0, 0.0),
  vec2(0.0, 1.0),
  vec2(1.0, 1.0)
);

uniform vec4 u_rect;       // (left, top, width, height) in CSS px
uniform vec2 u_viewport;   // (vpWidth, vpHeight) in CSS px

out vec2 v_uv;

void main() {
  vec2 unit = UNIT_QUAD[gl_VertexID];
  vec2 posPx = u_rect.xy + unit * u_rect.zw;

  float ndcX = (posPx.x / max(u_viewport.x, 1.0)) * 2.0 - 1.0;
  float ndcY = 1.0 - (posPx.y / max(u_viewport.y, 1.0)) * 2.0;

  v_uv = unit;
  gl_Position = vec4(ndcX, ndcY, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_texA;
uniform sampler2D u_texB;
uniform vec2 u_rectSize;
uniform vec2 u_sizeA;
uniform vec2 u_sizeB;
uniform vec2 u_focal;
uniform vec2 u_parallaxA;
uniform vec2 u_parallaxB;

// Mode flags:
// 0 = pure plate, 1 = doorway veil, 2 = aperture wipe, 3 = relighting plate, 4 = solid plaster fill
uniform int u_mode;

uniform float u_reveal;
uniform float u_veilOpen;
uniform float u_veilPos;
uniform float u_veilSide;
uniform float u_wipeProgress;
uniform float u_wipeDir;

// Relighting parameters
uniform float u_timeOfDay;     // 0.0 = 07:30, 0.5 = 12:00, 1.0 = 18:15
uniform vec4 u_relightParams;  // (skylightCutoff, warmGlowGain, morningHaze, skyZoneY)
uniform float u_clock;
uniform float u_breath;
uniform float u_opacity;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 computeCoverUV(
  vec2 uv,
  vec2 frameSize,
  vec2 imgSize,
  vec2 focal,
  vec2 offset,
  float scaleReserve
) {
  float vpAspect = max(frameSize.x, 1.0) / max(frameSize.y, 1.0);
  float imgAspect = max(imgSize.x, 1.0) / max(imgSize.y, 1.0);

  vec2 scale = vec2(1.0);
  if (vpAspect > imgAspect) {
    scale.y = imgAspect / max(vpAspect, 1e-4);
  } else {
    scale.x = vpAspect / max(imgAspect, 1e-4);
  }

  scale *= scaleReserve;
  vec2 mapped = (uv - 0.5) * scale + focal + offset;
  return clamp(mapped, vec2(0.0015), vec2(0.9985));
}

vec3 sampleSoftInteriorBloom(sampler2D tex, vec2 uv, vec2 texSize, float cutoff, float skyZoneY) {
  vec2 texel = 1.0 / max(texSize, vec2(1.0));
  vec2 radius = texel * 11.0;

  vec3 accum = vec3(0.0);
  float totalWeight = 0.0;

  const vec2 OFFSETS[9] = vec2[9](
    vec2(0.0, 0.0),
    vec2(1.0, 0.0),
    vec2(-1.0, 0.0),
    vec2(0.0, 1.0),
    vec2(0.0, -1.0),
    vec2(0.75, 0.75),
    vec2(-0.75, 0.75),
    vec2(0.75, -0.75),
    vec2(-0.75, -0.75)
  );

  for (int i = 0; i < 9; i++) {
    vec2 sUv = clamp(uv + OFFSETS[i] * radius, vec2(0.002), vec2(0.998));
    vec3 sCol = texture(tex, sUv).rgb;
    float sLum = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
    // Warm architectural interior zones (excluding cool high-altitude exterior sky cutouts)
    float warmth = clamp((sCol.r - sCol.b * 0.72) * 2.4, 0.0, 1.0);
    float interiorBias = smoothstep(skyZoneY * 0.45, min(0.95, skyZoneY + 0.35), sUv.y);
    float lightZone = smoothstep(0.28, cutoff, sLum) * (0.45 + 0.55 * warmth) * (0.38 + 0.62 * interiorBias);
    float w = (i == 0) ? 0.28 : 0.09;
    accum += sCol * lightZone * w;
    totalWeight += w;
  }

  return accum / max(totalWeight, 1e-4);
}

vec3 applyArchitecturalRelight(vec3 col, vec2 uv, vec2 imgSize) {
  float tod = clamp(u_timeOfDay, 0.0, 1.0);
  float morningAmt = clamp(1.0 - tod * 2.0, 0.0, 1.0);
  float blueHourAmt = clamp((tod - 0.5) * 2.0, 0.0, 1.0);

  float skylightCutoff = u_relightParams.x;
  float warmGlowGain = u_relightParams.y;
  float morningHaze = u_relightParams.z;
  float skyZoneY = u_relightParams.w;

  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float shadowMask = 1.0 - smoothstep(0.08, 0.46, luma);
  float midMask = smoothstep(0.10, 0.44, luma) * (1.0 - smoothstep(0.55, 0.88, luma));
  float highMask = smoothstep(skylightCutoff - 0.14, 0.96, luma);

  // Differentiate high-altitude sky aperture vs interior lower/mid architectural walls
  float upperZone = 1.0 - smoothstep(skyZoneY * 0.4, min(0.98, skyZoneY + 0.25), uv.y);
  float skyMask = highMask * upperZone;

  vec3 result = col;

  // 1) 07:30 Morning: crisp diffuse cool cyan sky scatter & lowered glare
  if (morningAmt > 0.001) {
    vec3 coolMorningTint = col * vec3(0.92, 0.97, 1.06) + vec3(0.016, 0.024, 0.036);
    result = mix(result, coolMorningTint, (shadowMask * 0.72 + midMask * 0.42) * morningAmt);

    // Subtle aerial mist haze & gentle morning luminance softening
    vec3 mistTone = vec3(0.93, 0.95, 0.97);
    result = mix(result, mistTone, skyMask * 0.18 * morningHaze * morningAmt);
    float gammaSafe = mix(1.0, 0.95, morningAmt);
    result = pow(max(result, vec3(1e-4)), vec3(gammaSafe));
  }

  // 2) 18:15 Blue Hour: twilight slate-blue ambient + 2900K warm interior architectural glow
  if (blueHourAmt > 0.001) {
    // Exterior sky & skylight openings sink into twilight cobalt-slate
    vec3 twilightSky = result * vec3(0.56, 0.67, 0.88);
    result = mix(result, twilightSky, (skyMask * 0.78 + shadowMask * 0.65) * blueHourAmt);

    // Cool down shadow stone/concrete crevices
    vec3 duskShadow = result * vec3(0.70, 0.78, 0.94);
    result = mix(result, duskShadow, shadowMask * 0.45 * blueHourAmt);

    // Warm 2900K amber inner glow radiating onto interior stone, timber & midtone washes
    float warmthKey = clamp((col.r - col.b * 0.68) * 2.2, 0.0, 1.0);
    float interiorDepth = smoothstep(0.18, 0.92, uv.y);
    float interiorWashMask = (midMask * 0.78 + (1.0 - upperZone) * highMask * 0.45) * (0.35 + 0.65 * warmthKey) * (0.45 + 0.55 * interiorDepth);

    vec3 amberWash = result * vec3(1.16, 0.94, 0.70) + vec3(0.085, 0.044, 0.012);
    result = mix(result, amberWash, clamp(interiorWashMask * warmGlowGain * blueHourAmt, 0.0, 0.92));

    // Soft separable micro-bloom around interior lit zones
    vec3 bloomSample = sampleSoftInteriorBloom(u_texA, uv, imgSize, skylightCutoff, skyZoneY);
    vec3 warmBloom = bloomSample * vec3(1.15, 0.80, 0.46) * 0.34 * warmGlowGain * blueHourAmt;
    result += warmBloom;

    // Gentle museum print contrast deepening + micro film grain breathing
    result = pow(max(result, vec3(1e-4)), vec3(mix(1.0, 1.06, blueHourAmt)));
    float grain = (hash12(gl_FragCoord.xy + vec2(fract(u_clock * 0.37) * 97.0)) - 0.5) * 0.013 * blueHourAmt;
    result += vec3(grain);
  }

  return clamp(result, 0.0, 1.0);
}

void main() {
  // Architectural plaster fill (for portal backdrop)
  if (u_mode == 4) {
    outColor = vec4(vec3(0.9569, 0.9490, 0.9333) * u_opacity, u_opacity);
    return;
  }

  // Anti-aliased top-to-bottom reveal curtain inside WebGL2
  float revealAlpha = 1.0;
  if (u_reveal < 0.999) {
    float edgeR = clamp(u_reveal, 0.0, 1.0);
    revealAlpha = 1.0 - smoothstep(max(0.0, edgeR - 0.018), edgeR + 0.002, v_uv.y);
    if (revealAlpha <= 0.002) {
      discard;
    }
  }

  float pxWidth = max(u_rectSize.x, 1.0);
  float pxFeather = 1.35 / pxWidth;

  vec3 finalRgb = vec3(0.9569, 0.9490, 0.9333);

  if (u_mode == 0) {
    // Pure single plate (Opening plate / Next threshold / Portal)
    vec2 uvA = computeCoverUV(v_uv, u_rectSize, u_sizeA, u_focal, u_parallaxA, 0.958);
    finalRgb = texture(u_texA, uvA).rgb;
  } else if (u_mode == 1) {
    // Threshold Doorway Veil: Exterior (texA) <-> Interior (texB)
    vec2 uvA = computeCoverUV(v_uv, u_rectSize, u_sizeA, u_focal, u_parallaxA, 0.955);
    // Interior sits slightly recessed in depth for tactile step-inside parallax
    vec2 uvB = computeCoverUV(v_uv, u_rectSize, u_sizeB, u_focal, u_parallaxB * 1.15, 0.945);

    vec3 colExt = texture(u_texA, uvA).rgb;
    vec3 colInt = texture(u_texB, uvB).rgb;

    float slitX = clamp(u_veilPos, 0.0, 1.0);
    float veilEdgeDist = (u_veilSide < 0.0) ? slitX : (1.0 - slitX);

    if (veilEdgeDist <= 0.002) {
      finalRgb = colExt;
    } else {
      // Pure opaque architectural doorway split along cursor X (zero ghost crossfade)
      float intMask = 0.0;
      if (u_veilSide < 0.0) {
        // Interior opens from left jamb to slitX
        intMask = 1.0 - smoothstep(slitX - pxFeather, slitX + pxFeather, v_uv.x);
      } else {
        // Interior opens from right jamb to slitX
        intMask = smoothstep(slitX - pxFeather, slitX + pxFeather, v_uv.x);
      }

      // Subtle architectural depth shadow cast onto exterior side near threshold edge
      float distPx = abs(v_uv.x - slitX) * pxWidth;
      float outerSide = 1.0 - intMask;
      float edgeAtten = smoothstep(0.006, 0.045, slitX) * (1.0 - smoothstep(0.955, 0.994, slitX));
      float jambShadow = exp(-pow(max(distPx / 20.0, 1e-4), 2.0)) * outerSide * 0.15 * edgeAtten;

      // Ultra-refined 1px architectural daylight hairline along the doorway slit
      float hairline = exp(-pow(max(distPx / 0.9, 1e-4), 2.0)) * 0.25 * edgeAtten;

      vec3 extShaded = colExt * (1.0 - jambShadow);
      finalRgb = mix(extShaded, colInt, intMask) + vec3(0.98, 0.96, 0.93) * hairline;
    }
  } else if (u_mode == 2) {
    // Aperture Wipe (Hero slide transitions & Preview cards) with optional Doorway Veil overlay
    vec2 uvA = computeCoverUV(v_uv, u_rectSize, u_sizeA, u_focal, u_parallaxA, 0.956);
    vec2 uvB = computeCoverUV(v_uv, u_rectSize, u_sizeB, u_focal, u_parallaxA, 0.956);
    vec3 colA = texture(u_texA, uvA).rgb;
    vec3 colB = texture(u_texB, uvB).rgb;

    float p = clamp(u_wipeProgress, 0.0, 1.0);
    float axis = u_wipeDir >= 0.0 ? v_uv.x : (1.0 - v_uv.x);
    float feather = 0.018;
    float edge = mix(-feather, 1.0 + feather, p);
    float wipeMask = 1.0 - smoothstep(edge - feather, edge + feather, axis);
    vec3 baseRgb = mix(colA, colB, wipeMask);

    float seamDist = abs(axis - edge) * pxWidth;
    float activeFade = sin(p * 3.14159265);
    float seamGlint = exp(-pow(max(seamDist / 2.2, 1e-4), 2.0)) * 0.09 * activeFade;
    finalRgb = baseRgb + vec3(seamGlint);
  } else if (u_mode == 3) {
    // Monograph Interior Plate with Photo-Based Architectural Relighting Shader
    vec2 uvInt = computeCoverUV(v_uv, u_rectSize, u_sizeA, u_focal, u_parallaxA, 0.962);
    vec3 rawInt = texture(u_texA, uvInt).rgb;
    finalRgb = applyArchitecturalRelight(rawInt, uvInt, u_sizeA);
  }

  // Imperceptible atmospheric light breath (<= 1.0% luminance modulation)
  float breathScale = 1.0 + sin(u_breath) * 0.008;
  finalRgb = clamp(finalRgb * breathScale, 0.0, 1.0);

  float alpha = clamp(revealAlpha * u_opacity, 0.0, 1.0);
  outColor = vec4(finalRgb * alpha, alpha);
}
`;

export class SpatialGalleryGL {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  private textureCache = new Map<string, LoadedTexture>();
  private loadingSrcs = new Set<string>();
  private fallbackTex: LoadedTexture | null = null;
  private slots = new Map<string, InternalSlot>();
  private portal: PortalAnimation | null = null;

  private glReady = false;
  private disposed = false;
  private rafId: number | null = null;
  private lastTick = 0;
  private clockSec = 0;
  private breathPhase = 0;

  private stepHook: ((dtMs: number) => void) | null = null;
  private getScrollVelocity: () => number = () => 0;
  private onDoorwaySoundCue: ((opening: boolean) => void) | null = null;

  constructor(options?: {
    onBeforeRender?: (dtMs: number) => void;
    getScrollVelocity?: () => number;
    onDoorwaySoundCue?: (opening: boolean) => void;
  }) {
    this.stepHook = options?.onBeforeRender ?? null;
    this.getScrollVelocity = options?.getScrollVelocity ?? (() => 0);
    this.onDoorwaySoundCue = options?.onDoorwaySoundCue ?? null;

    this.canvas = document.createElement('canvas');
    this.canvas.id = 'spatial-gl-canvas';
    this.canvas.className = 'spatial-gl-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.canvas);

    this.initContext();
    this.bindWindowEvents();
    this.startLoop();
  }

  public isReady(): boolean {
    return this.glReady;
  }

  private initContext(): void {
    if (prefersReducedMotion()) {
      this.glReady = false;
      document.documentElement.classList.remove('gl-active');
      return;
    }

    const gl = this.canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      this.glReady = false;
      return;
    }

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    const vao = gl.createVertexArray();
    const fallbackTex = gl.createTexture();
    if (!fallbackTex) return;
    gl.bindTexture(gl.TEXTURE_2D, fallbackTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([236, 233, 227, 255])
    );

    this.gl = gl;
    this.program = prog;
    this.vao = vao;
    this.fallbackTex = { texture: fallbackTex, width: 1, height: 1 };

    const names = [
      'u_rect',
      'u_viewport',
      'u_texA',
      'u_texB',
      'u_rectSize',
      'u_sizeA',
      'u_sizeB',
      'u_focal',
      'u_parallaxA',
      'u_parallaxB',
      'u_mode',
      'u_reveal',
      'u_veilOpen',
      'u_veilPos',
      'u_veilSide',
      'u_wipeProgress',
      'u_wipeDir',
      'u_timeOfDay',
      'u_relightParams',
      'u_clock',
      'u_breath',
      'u_opacity',
    ];
    for (const n of names) {
      this.uniforms[n] = gl.getUniformLocation(prog, n);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.resizeCanvas();
    this.glReady = true;
    document.documentElement.classList.add('gl-active');
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  public preloadImages(srcs: string[]): void {
    srcs.forEach((src) => this.ensureTexture(src));
  }

  private ensureTexture(src: string): LoadedTexture | null {
    if (!src) return this.fallbackTex;
    const cached = this.textureCache.get(src);
    if (cached) return cached;

    if (!this.gl) return null;
    if (this.loadingSrcs.has(src)) return this.fallbackTex;

    this.loadingSrcs.add(src);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      this.loadingSrcs.delete(src);
      if (this.disposed || !this.gl || img.naturalWidth === 0) return;
      if (this.textureCache.has(src)) return;
      const tex = this.gl.createTexture();
      if (!tex) return;
      this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
      this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
      this.gl.texImage2D(
        this.gl.TEXTURE_2D,
        0,
        this.gl.RGBA,
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        img
      );
      this.textureCache.set(src, {
        texture: tex,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    img.onerror = () => {
      this.loadingSrcs.delete(src);
    };
    img.src = src;

    return this.fallbackTex;
  }

  private bindWindowEvents(): void {
    const onResize = () => this.resizeCanvas();
    window.addEventListener('resize', onResize, { passive: true });
    this.cleanupWindow = () => window.removeEventListener('resize', onResize);
  }

  private cleanupWindow: () => void = () => {};

  private resizeCanvas(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = rect.width || window.innerWidth;
    const cssH = rect.height || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    if (this.gl) {
      this.gl.viewport(0, 0, targetW, targetH);
    }
  }

  public registerSlot(opts: RegisterSlotOptions): void {
    this.unregisterSlot(opts.id);
    this.ensureTexture(opts.extSrc);
    if (opts.intSrc) this.ensureTexture(opts.intSrc);

    const slot: InternalSlot = {
      id: opts.id,
      el: opts.el,
      kind: opts.kind,
      extSrc: opts.extSrc,
      intSrc: opts.intSrc ?? opts.extSrc,
      prevExtSrc: opts.extSrc,
      focalX: opts.focalX ?? 0.5,
      focalY: opts.focalY ?? 0.5,
      relight: opts.relight ?? {
        skylightCutoff: 0.78,
        warmGlowGain: 1.1,
        morningHaze: 1.0,
        twilightDarken: 0.92,
        skyZoneY: 0.4,
      },
      parallaxStrength: opts.parallaxStrength ?? 0.015,
      revealTarget: opts.revealed === false ? 0 : 1,
      revealCurrent: opts.revealed === false ? 0 : 1,
      revealAnimating: false,
      revealStart: 0,
      revealDelay: 0,
      revealDuration: 720,
      hovered: false,
      veilOpenTarget: 0,
      veilOpenCurrent: 0,
      veilPosTarget: 1.0,
      veilPosCurrent: 1.0,
      veilSide: 1,
      lastReportedPct: -1,
      ptrTargetX: 0,
      ptrTargetY: 0,
      ptrCurrentX: 0,
      ptrCurrentY: 0,
      isWiping: false,
      wipeStart: 0,
      wipeDuration: 680,
      wipeDir: 1,
      timeOfDayTarget: 0.5,
      timeOfDayCurrent: 0.5,
      onVeilChange: opts.onVeilChange,
      cleanupListeners: () => {},
    };

    const onEnter = (e: PointerEvent) => {
      slot.hovered = true;
      const rect = slot.el.getBoundingClientRect();
      const nx = rect.width > 0 ? clamp((e.clientX - rect.left) / rect.width, 0.03, 0.97) : 0.5;

      if (slot.kind === 'doorway-tile' || slot.kind === 'hero' || slot.kind === 'aperture-preview') {
        const edgeDist = slot.veilSide < 0 ? slot.veilPosCurrent : 1.0 - slot.veilPosCurrent;
        if (edgeDist < 0.04) {
          if (nx <= 0.5) {
            slot.veilSide = -1;
            slot.veilPosCurrent = 0.0;
          } else {
            slot.veilSide = 1;
            slot.veilPosCurrent = 1.0;
          }
        }
        slot.veilPosTarget = nx;
        slot.veilOpenTarget = 1;
        this.onDoorwaySoundCue?.(true);
      }
    };

    const onMove = (e: PointerEvent) => {
      const rect = slot.el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nx = clamp((e.clientX - rect.left) / rect.width, 0.02, 0.98);
      const ny = clamp((e.clientY - rect.top) / rect.height, 0.02, 0.98);

      slot.ptrTargetX = (nx - 0.5) * 2 * -slot.parallaxStrength;
      slot.ptrTargetY = (ny - 0.5) * 2 * -slot.parallaxStrength;

      if (slot.kind === 'doorway-tile' || slot.kind === 'hero' || slot.kind === 'aperture-preview') {
        slot.veilPosTarget = nx;
        slot.veilOpenTarget = 1;
      }
    };

    const onLeave = () => {
      slot.hovered = false;
      slot.ptrTargetX = 0;
      slot.ptrTargetY = 0;

      if (slot.kind === 'doorway-tile' || slot.kind === 'hero' || slot.kind === 'aperture-preview') {
        slot.veilOpenTarget = 0;
        slot.veilPosTarget = slot.veilSide < 0 ? 0.0 : 1.0;
        this.onDoorwaySoundCue?.(false);
      }
    };

    slot.el.addEventListener('pointerenter', onEnter);
    slot.el.addEventListener('pointermove', onMove, { passive: true });
    slot.el.addEventListener('pointerleave', onLeave);

    slot.cleanupListeners = () => {
      slot.el.removeEventListener('pointerenter', onEnter);
      slot.el.removeEventListener('pointermove', onMove);
      slot.el.removeEventListener('pointerleave', onLeave);
    };

    this.slots.set(opts.id, slot);
  }

  public registerHeroSlideshow(
    id: string,
    el: HTMLElement,
    slides: HeroSlideEntry[],
    callbacks: {
      onSlideChange?: (index: number) => void;
      onProgress?: (fraction: number) => void;
      onVeilChange?: (state: { active: boolean; interiorPct: number; slitX: number }) => void;
    }
  ): void {
    slides.forEach((s) => {
      this.ensureTexture(s.extSrc);
      this.ensureTexture(s.intSrc);
    });

    const first = slides[0];
    if (!first) return;

    this.registerSlot({
      id,
      el,
      kind: 'hero',
      extSrc: first.extSrc,
      intSrc: first.intSrc,
      focalX: first.focalX,
      focalY: first.focalY,
      parallaxStrength: 0.015,
      revealed: true,
      onVeilChange: callbacks.onVeilChange,
    });

    const slot = this.slots.get(id);
    if (!slot) return;
    slot.heroSlides = slides;
    slot.heroIdx = 0;
    slot.heroTargetIdx = 0;
    slot.heroElapsed = 0;
    slot.heroSlideDuration = 7600;
    slot.heroCallbacks = callbacks;
  }

  public goToHeroSlide(slotId: string, index: number): void {
    const slot = this.slots.get(slotId);
    if (!slot || !slot.heroSlides?.length) return;

    const len = slot.heroSlides.length;
    const normalized = ((index % len) + len) % len;
    const currentIdx = slot.heroTargetIdx ?? 0;
    if (normalized === currentIdx && !slot.isWiping) return;

    const prevSlide = slot.heroSlides[currentIdx];
    const nextSlide = slot.heroSlides[normalized];
    if (!nextSlide) return;

    slot.wipeDir =
      normalized > currentIdx || (currentIdx === len - 1 && normalized === 0) ? 1 : -1;
    slot.heroIdx = currentIdx;
    slot.heroTargetIdx = normalized;
    slot.heroElapsed = 0;

    slot.prevExtSrc = prevSlide?.extSrc ?? slot.extSrc;
    slot.extSrc = nextSlide.extSrc;
    slot.intSrc = nextSlide.intSrc;
    slot.focalX = nextSlide.focalX;
    slot.focalY = nextSlide.focalY;

    if (this.glReady && !prefersReducedMotion()) {
      slot.isWiping = true;
      slot.wipeStart = performance.now();
      slot.wipeDuration = 1020;
    }

    slot.heroCallbacks?.onSlideChange?.(normalized);
  }

  public getHeroActiveIndex(slotId: string): number {
    return this.slots.get(slotId)?.heroTargetIdx ?? 0;
  }

  public updateSlotMedia(
    slotId: string,
    extSrc: string,
    intSrc?: string,
    animateAperture = true
  ): void {
    const slot = this.slots.get(slotId);
    if (!slot) return;
    this.ensureTexture(extSrc);
    if (intSrc) this.ensureTexture(intSrc);

    const changed = slot.extSrc !== extSrc;
    if (!changed && (!intSrc || slot.intSrc === intSrc)) return;

    slot.prevExtSrc = slot.extSrc;
    slot.extSrc = extSrc;
    if (intSrc) slot.intSrc = intSrc;

    if (animateAperture && changed && this.glReady && !prefersReducedMotion()) {
      slot.wipeDir = 1;
      slot.isWiping = true;
      slot.wipeStart = performance.now();
      slot.wipeDuration = 540;
    }
  }

  public setSlotRevealed(
    slotId: string,
    revealed: boolean,
    immediate = false,
    delayMs = 0
  ): void {
    const slot = this.slots.get(slotId);
    if (!slot) return;
    slot.revealTarget = revealed ? 1 : 0;
    if (immediate) {
      slot.revealAnimating = false;
      slot.revealCurrent = slot.revealTarget;
    } else if (revealed && slot.revealCurrent < 0.999) {
      slot.revealAnimating = true;
      slot.revealStart = performance.now();
      slot.revealDelay = delayMs;
    }
  }

  public setRelightTime(slotId: string, timeNorm: number, immediate = false): void {
    const slot = this.slots.get(slotId);
    if (!slot) return;
    const clamped = clamp(timeNorm, 0, 1);
    slot.timeOfDayTarget = clamped;
    if (immediate) {
      slot.timeOfDayCurrent = clamped;
    }
  }

  public setSlotVeilOverride(slotId: string, open: boolean, pos = 0.68): void {
    const slot = this.slots.get(slotId);
    if (!slot) return;
    if (open) {
      slot.veilSide = -1;
      slot.veilPosTarget = pos;
      slot.veilOpenTarget = 1;
    } else if (!slot.hovered) {
      slot.veilOpenTarget = 0;
    }
  }

  public unregisterSlot(slotId: string): void {
    const existing = this.slots.get(slotId);
    if (!existing) return;
    existing.cleanupListeners();
    this.slots.delete(slotId);
  }

  /**
   * Breakthrough 2: Shared-Element GPU Portal Expansion.
   * Morphs the clicked architectural photograph directly from its exact source coordinates
   * into the Monograph Opening Plate while plaster backdrop cross-fades cleanly.
   */
  public playPortalTransition(
    fromRect: DOMRect | null,
    imageSrc: string,
    durationMs: number,
    onMidSwap: () => HTMLElement | null,
    targetSlotId = 'monograph-ext'
  ): Promise<void> {
    return new Promise((resolve) => {
      if (!this.glReady || prefersReducedMotion() || !fromRect || fromRect.width < 10) {
        onMidSwap();
        resolve();
        return;
      }

      this.ensureTexture(imageSrc);
      const targetEl = onMidSwap();
      const targetRect = targetEl?.getBoundingClientRect() ?? null;

      if (!targetEl || !targetRect || targetRect.width < 10) {
        resolve();
        return;
      }

      this.portal = {
        active: true,
        mode: 'portal',
        startTime: performance.now(),
        duration: durationMs,
        fromRect,
        getToRect: () => (targetEl.isConnected ? targetEl.getBoundingClientRect() : targetRect),
        targetSlotId,
        src: imageSrc,
        backdropFadeOut: false,
        resolve,
      };
    });
  }

  /**
   * Architectural Shutter Veil fallback when target tile is off-screen (e.g., Index/Scale -> Back).
   */
  public playShutterTransition(onMidSwap: () => void): Promise<void> {
    return new Promise((resolve) => {
      if (!this.glReady || prefersReducedMotion()) {
        onMidSwap();
        resolve();
        return;
      }

      let swapped = false;
      const startTime = performance.now();
      const total = 440;

      const check = () => {
        if (this.disposed) {
          resolve();
          return;
        }
        const elapsed = performance.now() - startTime;
        if (!swapped && elapsed >= total * 0.45) {
          swapped = true;
          onMidSwap();
        }
        if (elapsed >= total) {
          this.portal = null;
          resolve();
          return;
        }
        window.requestAnimationFrame(check);
      };

      this.portal = {
        active: true,
        mode: 'curtain',
        startTime,
        duration: total,
        fromRect: new DOMRect(0, 0, window.innerWidth, window.innerHeight),
        getToRect: () => new DOMRect(0, 0, window.innerWidth, window.innerHeight),
        targetSlotId: '',
        src: '',
        backdropFadeOut: false,
        resolve,
      };

      window.requestAnimationFrame(check);
    });
  }

  private startLoop(): void {
    this.lastTick = performance.now();

    const frame = (now: number) => {
      if (this.disposed) return;

      const dtMs = Math.min(64, Math.max(1, now - this.lastTick));
      this.lastTick = now;

      // 1. Step smooth inertial scroll BEFORE measuring DOM bounding boxes
      this.stepHook?.(dtMs);

      // 2. Step animations & render unified WebGL2 canvas
      if (this.glReady && !document.hidden) {
        this.clockSec += dtMs * 0.001;
        this.breathPhase += dtMs * 0.00055;
        this.renderFrame(now, dtMs);
      }

      this.rafId = window.requestAnimationFrame(frame);
    };

    this.rafId = window.requestAnimationFrame(frame);
  }

  private isElementVisible(el: HTMLElement, rect: DOMRect, vpW: number, vpH: number): boolean {
    if (!el.isConnected) return false;
    if (rect.width < 2 || rect.height < 2) return false;
    if (rect.bottom < -40 || rect.top > vpH + 40) return false;
    if (rect.right < -40 || rect.left > vpW + 40) return false;
    if (el.closest('[hidden]')) return false;
    return true;
  }

  private renderFrame(now: number, dtMs: number): void {
    const gl = this.gl;
    const prog = this.program;
    if (!gl || !prog) return;

    const canvasRect = this.canvas.getBoundingClientRect();
    const vpW = canvasRect.width || window.innerWidth;
    const vpH = canvasRect.height || window.innerHeight;
    if (vpW <= 0 || vpH <= 0) return;

    this.resizeCanvas();

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(prog);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(this.uniforms.u_viewport, vpW, vpH);
    gl.uniform1f(this.uniforms.u_clock, this.clockSec);
    gl.uniform1f(this.uniforms.u_breath, this.breathPhase);

    const scrollVel = this.getScrollVelocity();
    const dtFactor = Math.min(1, dtMs / 16.667);

    // Determine if portal is currently hiding target monograph slot until handoff
    const portalActive = this.portal?.active ?? false;

    for (const slot of this.slots.values()) {
      // Advance Hero slideshow timer if active & visible
      if (slot.kind === 'hero' && slot.heroSlides && !portalActive) {
        const rect = slot.el.getBoundingClientRect();
        const visible = this.isElementVisible(slot.el, rect, vpW, vpH);
        if (visible && !slot.hovered && !slot.isWiping) {
          slot.heroElapsed = (slot.heroElapsed ?? 0) + dtMs;
          const dur = slot.heroSlideDuration ?? 7600;
          if (slot.heroElapsed >= dur) {
            this.goToHeroSlide(slot.id, (slot.heroTargetIdx ?? 0) + 1);
          }
          slot.heroCallbacks?.onProgress?.(Math.min(1, (slot.heroElapsed ?? 0) / dur));
        }
      }

      const rect = slot.el.getBoundingClientRect();
      if (!this.isElementVisible(slot.el, rect, vpW, vpH)) {
        continue;
      }

      // Skip underlying target plate during active portal flight so there is no double-draw
      if (portalActive && this.portal?.mode === 'portal' && slot.id === this.portal.targetSlotId) {
        continue;
      }

      // Smooth slot interpolations (timed easeOutQuint reveal curtain)
      if (slot.revealAnimating) {
        const elapsed = now - slot.revealStart - slot.revealDelay;
        if (elapsed <= 0) {
          slot.revealCurrent = 0;
        } else {
          const frac = clamp(elapsed / slot.revealDuration, 0, 1);
          slot.revealCurrent = easeOutQuint(frac);
          if (frac >= 1) {
            slot.revealAnimating = false;
          }
        }
      } else {
        slot.revealCurrent += (slot.revealTarget - slot.revealCurrent) * (1 - Math.pow(0.84, dtFactor));
      }
      if (slot.revealCurrent <= 0.002) continue;

      slot.ptrCurrentX += (slot.ptrTargetX - slot.ptrCurrentX) * (1 - Math.pow(0.90, dtFactor));
      slot.ptrCurrentY += (slot.ptrTargetY - slot.ptrCurrentY) * (1 - Math.pow(0.90, dtFactor));

      slot.veilOpenCurrent += (slot.veilOpenTarget - slot.veilOpenCurrent) * (1 - Math.pow(0.86, dtFactor));
      slot.veilPosCurrent += (slot.veilPosTarget - slot.veilPosCurrent) * (1 - Math.pow(0.82, dtFactor));

      if (slot.onVeilChange) {
        const openFrac = slot.veilSide < 0 ? slot.veilPosCurrent : 1 - slot.veilPosCurrent;
        const openPct = openFrac < 0.015 ? 0 : Math.min(100, Math.round(openFrac * 100));
        if (openPct !== slot.lastReportedPct) {
          slot.lastReportedPct = openPct;
          slot.onVeilChange({
            active: openPct > 1,
            interiorPct: openPct,
            slitX: slot.veilPosCurrent,
          });
        }
      }

      slot.timeOfDayCurrent += (slot.timeOfDayTarget - slot.timeOfDayCurrent) * (1 - Math.pow(0.84, dtFactor));

      // Compute viewport-based subtle vertical depth micro-parallax (max +-1.6%)
      const centerNorm = clamp(((rect.top + rect.height * 0.5) / vpH - 0.5) * 2, -1, 1);
      const scrollParallaxY = centerNorm * -0.011 + scrollVel * -0.008;

      let modeInt = 0;
      let texA = this.ensureTexture(slot.extSrc) ?? this.fallbackTex!;
      let texB = this.ensureTexture(slot.intSrc) ?? texA;
      let wipeProg = 0;

      if (slot.isWiping) {
        const raw = (now - slot.wipeStart) / slot.wipeDuration;
        if (raw >= 1) {
          slot.isWiping = false;
          slot.prevExtSrc = slot.extSrc;
          wipeProg = 0;
        } else {
          wipeProg = easeInOutCubic(raw);
          modeInt = 2;
          texA = this.ensureTexture(slot.prevExtSrc) ?? texA;
          texB = this.ensureTexture(slot.extSrc) ?? texB;
        }
      }

      if (!slot.isWiping) {
        if (slot.kind === 'relight-plate') {
          modeInt = 3;
        } else if (slot.kind === 'doorway-tile' || slot.kind === 'hero' || slot.kind === 'aperture-preview') {
          modeInt = 1;
        } else {
          modeInt = 0;
        }
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA.texture);
      gl.uniform1i(this.uniforms.u_texA, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texB.texture);
      gl.uniform1i(this.uniforms.u_texB, 1);

      gl.uniform4f(this.uniforms.u_rect, rect.left, rect.top, rect.width, rect.height);
      gl.uniform2f(this.uniforms.u_rectSize, rect.width, rect.height);
      gl.uniform2f(this.uniforms.u_sizeA, texA.width, texA.height);
      gl.uniform2f(this.uniforms.u_sizeB, texB.width, texB.height);
      gl.uniform2f(this.uniforms.u_focal, slot.focalX, slot.focalY);
      gl.uniform2f(this.uniforms.u_parallaxA, slot.ptrCurrentX, slot.ptrCurrentY + scrollParallaxY);
      gl.uniform2f(this.uniforms.u_parallaxB, slot.ptrCurrentX * 1.25, slot.ptrCurrentY + scrollParallaxY * 1.2);
      gl.uniform1i(this.uniforms.u_mode, modeInt);
      gl.uniform1f(this.uniforms.u_reveal, slot.revealCurrent);
      gl.uniform1f(this.uniforms.u_veilOpen, slot.veilOpenCurrent);
      gl.uniform1f(this.uniforms.u_veilPos, slot.veilPosCurrent);
      gl.uniform1f(this.uniforms.u_veilSide, slot.veilSide);
      gl.uniform1f(this.uniforms.u_wipeProgress, wipeProg);
      gl.uniform1f(this.uniforms.u_wipeDir, slot.wipeDir);
      gl.uniform1f(this.uniforms.u_timeOfDay, slot.timeOfDayCurrent);
      gl.uniform4f(
        this.uniforms.u_relightParams,
        slot.relight.skylightCutoff,
        slot.relight.warmGlowGain,
        slot.relight.morningHaze,
        slot.relight.skyZoneY
      );
      gl.uniform1f(this.uniforms.u_opacity, 1.0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // Draw active Portal or Shutter Veil overlay LAST so it floats cleanly above page
    if (this.portal && this.portal.active) {
      const pAnim = this.portal;
      const raw = (now - pAnim.startTime) / pAnim.duration;

      if (pAnim.mode === 'curtain') {
        const alpha = raw < 0.45 ? easeInOutCubic(raw / 0.45) : 1 - easeInOutCubic((raw - 0.45) / 0.55);
        gl.uniform4f(this.uniforms.u_rect, 0, 0, vpW, vpH);
        gl.uniform2f(this.uniforms.u_rectSize, vpW, vpH);
        gl.uniform1i(this.uniforms.u_mode, 4);
        gl.uniform1f(this.uniforms.u_reveal, 1.0);
        gl.uniform1f(this.uniforms.u_opacity, clamp(alpha, 0, 1));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        // Portal Expansion
        const t = easeOutQuint(clamp(raw, 0, 1));
        const toRect = pAnim.getToRect() ?? pAnim.fromRect;

        // Plaster veil fills page smoothly beneath the flying photograph
        const bgAlpha = raw < 0.36 ? easeInOutCubic(raw / 0.36) : raw > 0.85 ? 1 - (raw - 0.85) / 0.15 : 1.0;
        gl.uniform4f(this.uniforms.u_rect, 0, 0, vpW, vpH);
        gl.uniform2f(this.uniforms.u_rectSize, vpW, vpH);
        gl.uniform1i(this.uniforms.u_mode, 4);
        gl.uniform1f(this.uniforms.u_reveal, 1.0);
        gl.uniform1f(this.uniforms.u_opacity, clamp(bgAlpha, 0, 1));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        const x = pAnim.fromRect.left + (toRect.left - pAnim.fromRect.left) * t;
        const y = pAnim.fromRect.top + (toRect.top - pAnim.fromRect.top) * t;
        const w = pAnim.fromRect.width + (toRect.width - pAnim.fromRect.width) * t;
        const h = pAnim.fromRect.height + (toRect.height - pAnim.fromRect.height) * t;

        const tex = this.ensureTexture(pAnim.src) ?? this.fallbackTex!;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex.texture);
        gl.uniform1i(this.uniforms.u_texA, 0);
        gl.uniform4f(this.uniforms.u_rect, x, y, w, h);
        gl.uniform2f(this.uniforms.u_rectSize, w, h);
        gl.uniform2f(this.uniforms.u_sizeA, tex.width, tex.height);
        gl.uniform2f(this.uniforms.u_focal, 0.5, 0.5);
        gl.uniform2f(this.uniforms.u_parallaxA, 0, 0);
        gl.uniform1i(this.uniforms.u_mode, 0);
        gl.uniform1f(this.uniforms.u_reveal, 1.0);
        gl.uniform1f(this.uniforms.u_opacity, 1.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        if (raw >= 1) {
          pAnim.active = false;
          this.portal = null;
          pAnim.resolve();
        }
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.cleanupWindow();

    for (const slot of this.slots.values()) {
      slot.cleanupListeners();
    }
    this.slots.clear();

    if (this.gl) {
      for (const tex of this.textureCache.values()) {
        this.gl.deleteTexture(tex.texture);
      }
      if (this.fallbackTex) this.gl.deleteTexture(this.fallbackTex.texture);
      if (this.vao) this.gl.deleteVertexArray(this.vao);
      if (this.program) this.gl.deleteProgram(this.program);
    }

    this.canvas.remove();
    document.documentElement.classList.remove('gl-active');
  }
}
