import {
  createFullscreenProgram,
  createWebGL2Context,
  destroyFullscreenProgram,
  releaseWebGLContext,
  type FullscreenProgram,
} from '../gl/glUtils';

export type PrintMode = 'letterpress' | 'risograph' | 'inknib';
export type CraftSubstrateId = 'cotton' | 'ivory' | 'celadon';
export type CraftTypeVoice = 'serif' | 'grotesk' | 'mono';

export interface CraftRenderParams {
  text: string;
  voice: CraftTypeVoice;
  fontSize: number;
  tracking: number;
  leading: number;
  mode: PrintMode;
  substrate: CraftSubstrateId;
  // Letterpress params
  impressionDepth: number; // 0.3 .. 1.5
  inkSaturation: number;   // 0.25 .. 1.15
  // Risograph params
  risoDriftPx: number;     // 0 .. 10
  risoLpi: number;         // 28 .. 82
  // Ink & Nib capillary params
  paperAbsorbency: number; // 0.1 .. 1.2
  inkTone: number;         // 0.35 .. 1.15
}

export interface SpecimenBoundsPx {
  width: number;
  height: number;
}

const CRAFT_LAB_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uHeightTex; // R=mask, G=linearSDF(0.5=edge), B=nx, A=ny
uniform vec2 uResolution;
uniform vec2 uTexSize;
uniform int uMode;            // 0 = letterpress, 1 = risograph, 2 = inknib
uniform int uSubstrate;       // 0 = cotton, 1 = ivory, 2 = celadon
uniform float uImpression;    // 0.3..1.5
uniform float uInkSaturation; // 0.25..1.15
uniform vec2 uDriftUv;        // normalized UV drift
uniform float uHalftonePitch; // px per halftone cell
uniform float uAbsorbency;    // 0.1..1.2
uniform float uInkTone;       // 0.35..1.15

vec3 safeNorm3(vec3 v) {
  float l = length(v);
  return l > 1e-5 ? v / l : vec3(0.0, 0.0, 1.0);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float paperRelief(vec2 px, out float outFiberA, out float outFiberB) {
  float n1 = valueNoise(px * 0.045);
  float n2 = valueNoise(px * 0.18 + vec2(11.7, 5.3));
  vec2 f1 = vec2(px.x * 0.85 + px.y * 0.52, -px.x * 0.52 + px.y * 0.85);
  vec2 f2 = vec2(px.x * 0.38 - px.y * 0.92,  px.x * 0.92 + px.y * 0.38);
  outFiberA = valueNoise(vec2(f1.x * 0.09, f1.y * 0.50));
  outFiberB = valueNoise(vec2(f2.x * 0.11, f2.y * 0.46) + 29.4);
  float grain = valueNoise(px * 0.52);
  return n1 * 0.30 + n2 * 0.26 + outFiberA * 0.22 + outFiberB * 0.12 + grain * 0.10;
}

float halftoneDot(vec2 fragPx, float angleRad, float pitchPx, float intensity) {
  float c = cos(angleRad);
  float s = sin(angleRad);
  vec2 rotPx = mat2(c, -s, s, c) * fragPx;
  vec2 cell = rotPx / max(pitchPx, 2.0);
  vec2 local = fract(cell) - 0.5;
  float dist = length(local);
  float r = sqrt(max(intensity, 0.0)) * 0.62;
  float aa = 1.1 / max(pitchPx, 2.0);
  return 1.0 - smoothstep(r - aa, r + aa, dist);
}

vec4 sampleSpecimen(vec2 texUv) {
  float inBounds = step(0.0, texUv.x) * step(texUv.x, 1.0) * step(0.0, texUv.y) * step(texUv.y, 1.0);
  vec4 raw = texture(uHeightTex, clamp(texUv, vec2(0.0), vec2(1.0)));
  return mix(vec4(0.0, 1.0, 0.5, 0.5), raw, inBounds);
}

void main() {
  float bedAsp = uResolution.x / max(uResolution.y, 1.0);
  float texAsp = uTexSize.x / max(uTexSize.y, 1.0);
  vec2 centeredUv = vUv - 0.5;
  if (bedAsp >= texAsp) {
    centeredUv.x *= bedAsp / max(texAsp, 1e-4);
  } else {
    centeredUv.y *= texAsp / max(bedAsp, 1e-4);
  }
  vec2 specUv = centeredUv + 0.5;

  vec4 data = sampleSpecimen(specUv);
  float mask = data.r;
  float sdfNorm = data.g; // 0.5 on boundary; <0.5 inside, >0.5 outside
  float distPx = (sdfNorm - 0.5) * 28.0;
  vec2 glyphGradN = data.ba * 2.0 - 1.0;

  // Three clean archival papers (Cotton White / Book Ivory / Pale Celadon)
  vec3 paperCol = vec3(0.980, 0.969, 0.941); // #FAF7F0 Cotton White
  vec3 inkCol   = vec3(0.078, 0.075, 0.067); // #141311 Lampblack
  float fiberScale = 1.0;

  if (uSubstrate == 1) {
    paperCol = vec3(0.957, 0.933, 0.882); // #F4EEE1 Book Ivory
    inkCol   = vec3(0.086, 0.082, 0.075);
    fiberScale = 1.15;
  } else if (uSubstrate == 2) {
    paperCol = vec3(0.933, 0.949, 0.925); // #EEF2EC Pale Celadon Bamboo
    inkCol   = vec3(0.075, 0.086, 0.078);
    fiberScale = 1.38;
  }

  vec2 px = gl_FragCoord.xy;
  float eps = 1.4;
  float fiberA = 0.5;
  float fiberB = 0.5;
  float dummyA = 0.0;
  float dummyB = 0.0;
  float hC = paperRelief(px, fiberA, fiberB);
  float hX = paperRelief(px + vec2(eps, 0.0), dummyA, dummyB);
  float hY = paperRelief(px + vec2(0.0, eps), dummyA, dummyB);
  vec2 paperSlope = vec2((hX - hC), (hY - hC)) * (0.85 * fiberScale);
  vec3 paperN = safeNorm3(vec3(-paperSlope, 1.0));

  // Fixed, crisp, bright north-window natural daylight (no dark vignette or spotlight)
  vec3 L = safeNorm3(vec3(-0.36, 0.42, 0.83));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H = safeNorm3(L + V);

  float paperDiff = mix(0.982, 1.006, clamp(dot(paperN, L), 0.0, 1.0));
  vec3 litPaper = paperCol * paperDiff;
  vec3 outColor = litPaper;

  if (uMode == 0) {
    // ------------------------------------------------------------------
    // MODE 0: LETTERPRESS · 棉纸压印 (Crisp Deboss + Cotton Collar + Clean Daylight)
    // ------------------------------------------------------------------
    float depthGain = 3.0 * uImpression;
    vec3 N = safeNorm3(vec3(glyphGradN * depthGain - paperSlope * 0.7, 1.0));
    float ndotl = clamp(dot(N, L), 0.0, 1.0);
    float ndoth = clamp(dot(N, H), 0.0, 1.0);

    float trough = 1.0 - smoothstep(-4.8, 0.4, distPx);
    float ridge = smoothstep(0.0, 2.5, distPx) * exp(-max(distPx, 0.0) * 0.42);
    float ao = mix(1.0, 0.78, trough * clamp(uImpression, 0.0, 1.3));

    float bevelLight = mix(0.80, 1.12, ndotl);
    float rimSpec = pow(max(ndoth, 1e-4), 14.0) * 0.075 * length(glyphGradN) * clamp(uImpression, 0.0, 1.3);

    vec3 embossedPaper = litPaper * ao * mix(1.0, bevelLight, clamp(length(glyphGradN) * 1.3 + trough * 0.35, 0.0, 1.0));
    embossedPaper += vec3(rimSpec);
    embossedPaper *= (1.0 + ridge * 0.025 * ndotl);

    float fiberTooth = 0.90 + 0.10 * valueNoise(px * 0.45);
    float inkDensity = clamp(mask * uInkSaturation * fiberTooth, 0.0, 0.98);
    vec3 inkedFace = inkCol * mix(0.92, 1.06, ndotl) * mix(1.0, 0.86, trough * 0.45);

    outColor = mix(embossedPaper, inkedFace, inkDensity);
  } else if (uMode == 1) {
    // ------------------------------------------------------------------
    // MODE 1: RISOGRAPH · 孔版分色套印 (15° Vermilion / 75° Cobalt / 45° Carbon)
    // ------------------------------------------------------------------
    float mKey = sampleSpecimen(specUv).r;
    float mCobalt = sampleSpecimen(specUv - uDriftUv).r;
    float mVermilion = sampleSpecimen(specUv + uDriftUv).r;

    float grain = 0.88 + 0.12 * valueNoise(px * 0.38);

    float dKey = halftoneDot(px, 0.785398, max(3.6, uHalftonePitch), mKey * 0.38 * grain);
    float dCobalt = halftoneDot(px, 1.308997, max(3.6, uHalftonePitch), mCobalt * 0.92 * grain);
    float dVermilion = halftoneDot(px, 0.261799, max(3.6, uHalftonePitch), mVermilion * 0.92 * grain);

    vec3 cPigment = vec3(0.102, 0.271, 0.722);
    vec3 vPigment = vec3(0.851, 0.220, 0.118);
    vec3 kPigment = vec3(0.105, 0.100, 0.092);

    outColor = litPaper;
    outColor *= mix(vec3(1.0), cPigment, clamp(dCobalt * 0.88, 0.0, 1.0));
    outColor *= mix(vec3(1.0), vPigment, clamp(dVermilion * 0.90, 0.0, 1.0));
    outColor *= mix(vec3(1.0), kPigment, clamp(dKey * 0.74, 0.0, 1.0));
  } else {
    // ------------------------------------------------------------------
    // MODE 2: INK & NIB · 宣纸毛细墨韵 (Capillary Feathering + Edge Pooling)
    // ------------------------------------------------------------------
    float fiberBias = (fiberA * 0.56 + fiberB * 0.44) - 0.5;
    vec2 wickOffset = vec2(fiberA - 0.5, fiberB - 0.5) * (0.0028 * uAbsorbency * fiberScale);
    float distShifted = (sampleSpecimen(specUv + wickOffset).g - 0.5) * 28.0;
    float blendedDist = mix(distPx, distShifted, 0.52);

    // Capillary feathering along anisotropic paper fibers
    float featherWidth = 0.45 + uAbsorbency * 1.85 * fiberScale;
    float wickedDist = blendedDist + fiberBias * (2.6 * uAbsorbency * fiberScale);
    float inkShape = 1.0 - smoothstep(-0.65, featherWidth, wickedDist);

    // Ink pooling ring near meniscus boundary (pigment settles along stroke edge)
    float ringDist = abs(wickedDist + 0.85);
    float edgePooling = exp(-(ringDist * ringDist) / 2.2) * (0.28 + 0.22 * uAbsorbency);

    // Natural deeper ink pooling at thick stroke intersections
    float junctionPooling = smoothstep(-2.0, -7.2, distPx) * 0.30;

    // Subtle capillary bleed halo outside edge
    float bleedHalo = (1.0 - smoothstep(0.0, 1.5 + uAbsorbency * 2.8, wickedDist)) * (1.0 - inkShape);
    float granulation = 0.86 + 0.14 * (fiberA * 0.6 + valueNoise(px * 0.48) * 0.4);

    float density = clamp(
      (inkShape * (0.68 + edgePooling + junctionPooling) + bleedHalo * 0.22 * uAbsorbency) * uInkTone * granulation,
      0.0,
      0.97
    );

    // Warm pine-soot aqueous ink shifts slightly richer at pooled zones
    vec3 thinInk = mix(paperCol * 0.45, inkCol * 1.15, 0.65);
    vec3 deepInk = inkCol * 0.86;
    vec3 pooledTone = mix(thinInk, deepInk, clamp(edgePooling * 1.2 + junctionPooling + uInkTone * 0.45, 0.0, 1.0));

    outColor = mix(litPaper, pooledTone, density);
  }

  fragColor = vec4(clamp(outColor, vec3(0.0), vec3(1.0)), 1.0);
}
`;

export class CraftLabGLRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private prog: FullscreenProgram | null = null;
  private tex: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  private readonly texW = 960;
  private readonly texH = 540;
  private textCanvas: HTMLCanvasElement;
  private textCtx: CanvasRenderingContext2D;

  private alphaBuf: Float32Array;
  private distOutBuf: Float32Array;
  private distInBuf: Float32Array;
  private heightBuf: Float32Array;
  private smoothBuf: Float32Array;
  private sdfBuf: Float32Array;
  private rgbaBuf: Uint8Array;
  private edtF: Float32Array;
  private edtD: Float32Array;
  private edtV: Int32Array;
  private edtZ: Float32Array;

  private lastSignature = '';
  private lastParams: CraftRenderParams | null = null;
  private lastBounds: SpecimenBoundsPx = { width: 320, height: 140 };
  private isSupported = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.textCanvas = document.createElement('canvas');
    this.textCanvas.width = this.texW;
    this.textCanvas.height = this.texH;
    const tctx = this.textCanvas.getContext('2d', { willReadFrequently: true });
    if (!tctx) throw new Error('CraftLabGL text offscreen context unavailable');
    this.textCtx = tctx;

    const total = this.texW * this.texH;
    this.alphaBuf = new Float32Array(total);
    this.distOutBuf = new Float32Array(total);
    this.distInBuf = new Float32Array(total);
    this.heightBuf = new Float32Array(total);
    this.smoothBuf = new Float32Array(total);
    this.sdfBuf = new Float32Array(total);
    this.rgbaBuf = new Uint8Array(total * 4);

    const maxDim = Math.max(this.texW, this.texH);
    this.edtF = new Float32Array(maxDim);
    this.edtD = new Float32Array(maxDim);
    this.edtV = new Int32Array(maxDim);
    this.edtZ = new Float32Array(maxDim + 1);

    this.initGL();
  }

  public supported(): boolean {
    return this.isSupported;
  }

  private initGL(): void {
    const gl = createWebGL2Context(this.canvas, { alpha: false });
    if (!gl) return;

    const prog = createFullscreenProgram(gl, CRAFT_LAB_FRAG);
    if (!prog) {
      releaseWebGLContext(gl);
      return;
    }

    const tex = gl.createTexture();
    if (!tex) {
      destroyFullscreenProgram(gl, prog);
      releaseWebGLContext(gl);
      return;
    }

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      this.texW,
      this.texH,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.rgbaBuf
    );

    this.gl = gl;
    this.prog = prog;
    this.tex = tex;
    this.isSupported = true;

    gl.useProgram(prog.program);
    this.uniforms = {
      uHeightTex: gl.getUniformLocation(prog.program, 'uHeightTex'),
      uResolution: gl.getUniformLocation(prog.program, 'uResolution'),
      uTexSize: gl.getUniformLocation(prog.program, 'uTexSize'),
      uMode: gl.getUniformLocation(prog.program, 'uMode'),
      uSubstrate: gl.getUniformLocation(prog.program, 'uSubstrate'),
      uImpression: gl.getUniformLocation(prog.program, 'uImpression'),
      uInkSaturation: gl.getUniformLocation(prog.program, 'uInkSaturation'),
      uDriftUv: gl.getUniformLocation(prog.program, 'uDriftUv'),
      uHalftonePitch: gl.getUniformLocation(prog.program, 'uHalftonePitch'),
      uAbsorbency: gl.getUniformLocation(prog.program, 'uAbsorbency'),
      uInkTone: gl.getUniformLocation(prog.program, 'uInkTone'),
    };
  }

  public resize(cssW: number, cssH: number): void {
    if (!this.gl || cssW < 20 || cssH < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.floor(cssW * dpr);
    const h = Math.floor(cssH * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
    if (this.lastParams) {
      this.render(this.lastParams);
    }
  }

  public render(params: CraftRenderParams): SpecimenBoundsPx {
    this.lastParams = params;
    const sig = `${params.text}|${params.voice}|${params.fontSize}|${params.tracking.toFixed(3)}|${params.leading.toFixed(3)}`;
    if (sig !== this.lastSignature) {
      this.lastSignature = sig;
      this.lastBounds = this.rebuildHeightfieldTexture(params);
    }

    if (!this.gl || !this.prog || !this.tex) {
      return this.lastBounds;
    }

    const gl = this.gl;
    gl.useProgram(this.prog.program);
    gl.bindVertexArray(this.prog.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.uniforms.uHeightTex, 0);

    gl.uniform2f(this.uniforms.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.uniforms.uTexSize, this.texW, this.texH);

    const modeIdx = params.mode === 'letterpress' ? 0 : params.mode === 'risograph' ? 1 : 2;
    const subIdx = params.substrate === 'cotton' ? 0 : params.substrate === 'ivory' ? 1 : 2;

    gl.uniform1i(this.uniforms.uMode, modeIdx);
    gl.uniform1i(this.uniforms.uSubstrate, subIdx);

    gl.uniform1f(this.uniforms.uImpression, params.impressionDepth);
    gl.uniform1f(this.uniforms.uInkSaturation, params.inkSaturation);

    const driftX = params.risoDriftPx / Math.max(this.canvas.width, 1);
    const driftY = (-params.risoDriftPx * 0.65) / Math.max(this.canvas.height, 1);
    gl.uniform2f(this.uniforms.uDriftUv, driftX, driftY);

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pitchPx = ((105 - params.risoLpi) / 9.2) * dpr;
    gl.uniform1f(this.uniforms.uHalftonePitch, Math.max(3.6, pitchPx));

    gl.uniform1f(this.uniforms.uAbsorbency, params.paperAbsorbency);
    gl.uniform1f(this.uniforms.uInkTone, params.inkTone);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    return this.lastBounds;
  }

  private getFontDeclaration(voice: CraftTypeVoice, sizePx: number): string {
    switch (voice) {
      case 'serif':
        return `700 ${sizePx}px "Bodoni 72", "Didot", "Playfair Display", "Songti SC", "Noto Serif SC", "STSong", Georgia, serif`;
      case 'grotesk':
        return `800 ${sizePx}px "Helvetica Neue", "Neue Haas Grotesk", "Inter", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", system-ui, sans-serif`;
      case 'mono':
        return `600 ${sizePx}px "JetBrains Mono", "SF Mono", "Menlo", "Consolas", "PingFang SC", "Hiragino Sans GB", monospace`;
    }
  }

  private rebuildHeightfieldTexture(params: CraftRenderParams): SpecimenBoundsPx {
    const W = this.texW;
    const H = this.texH;
    const ctx = this.textCtx;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const scaleRatio = 1.45;
    const pxSize = Math.round(params.fontSize * scaleRatio);
    const trackPx = params.tracking * pxSize;

    ctx.font = this.getFontDeclaration(params.voice, pxSize);

    const rawLines = (params.text || 'GRAVITAS').split('\n').slice(0, 4);
    const lines = rawLines.map((line) => {
      const chars = Array.from(line);
      let lineW = 0;
      chars.forEach((ch, idx) => {
        const w = ctx.measureText(ch).width;
        lineW += w + (idx < chars.length - 1 ? trackPx : 0);
      });
      return { lineW };
    });

    const maxLineW = lines.reduce((m, l) => Math.max(m, l.lineW), 0);
    const fitScale = maxLineW > W - 88 ? (W - 88) / maxLineW : 1;
    const effPx = Math.max(20, pxSize * fitScale);
    const effTrack = params.tracking * effPx;
    const effLineH = effPx * params.leading;
    ctx.font = this.getFontDeclaration(params.voice, effPx);

    const measuredLines = rawLines.map((line) => {
      const chars = Array.from(line);
      let totalW = 0;
      const widths = chars.map((ch, idx) => {
        const w = ctx.measureText(ch).width;
        totalW += w + (idx < chars.length - 1 ? effTrack : 0);
        return w;
      });
      return { chars, widths, totalW };
    });

    const totalBlockH = measuredLines.length * effLineH;
    const startY = H * 0.5 - totalBlockH * 0.5 + effLineH * 0.5;
    let maxMeasuredW = 0;

    for (let li = 0; li < measuredLines.length; li++) {
      const line = measuredLines[li];
      maxMeasuredW = Math.max(maxMeasuredW, line.totalW);
      let x = W * 0.5 - line.totalW * 0.5;
      const y = startY + li * effLineH;
      for (let ci = 0; ci < line.chars.length; ci++) {
        ctx.fillText(line.chars[ci], x, y);
        x += line.widths[ci] + effTrack;
      }
    }

    const img = ctx.getImageData(0, 0, W, H).data;
    const total = W * H;
    const INF = 1e12;

    for (let i = 0; i < total; i++) {
      const a = img[i * 4 + 3] / 255;
      this.alphaBuf[i] = a;
      const inside = a >= 0.5;
      this.distOutBuf[i] = inside ? 0 : INF;
      this.distInBuf[i] = inside ? INF : 0;
    }

    this.computeEDT2D(this.distOutBuf, W, H);
    this.computeEDT2D(this.distInBuf, W, H);

    const bevelPx = 6.5;
    for (let i = 0; i < total; i++) {
      const a = this.alphaBuf[i];
      const dOut = Math.sqrt(this.distOutBuf[i]);
      const dIn = Math.sqrt(this.distInBuf[i]);

      // Linear SDF encoded symmetrically around 0.5 (-14px..+14px)
      const signedDist = dOut > 0 ? dOut : -dIn;
      const aaOffset = a > 0.02 && a < 0.98 ? 0.5 - a : 0;
      this.sdfBuf[i] = Math.max(0, Math.min(1, 0.5 + (signedDist + aaOffset) / 28.0));

      let h = 0.5;
      if (dOut > 0) {
        h = 0.5 + 0.13 * Math.exp(-dOut * 0.42);
      } else {
        const t = Math.min(1, dIn / bevelPx);
        const smoothT = t * t * (3 - 2 * t);
        h = 0.5 - 0.42 * smoothT;
      }
      if (a > 0.02 && a < 0.98) {
        h = 0.52 * (1 - a) + 0.44 * a;
      }
      this.heightBuf[i] = h;
    }

    this.smoothPass(this.heightBuf, this.smoothBuf, W, H);
    this.smoothPass(this.smoothBuf, this.heightBuf, W, H);

    for (let y = 0; y < H; y++) {
      const ym = Math.max(0, y - 1);
      const yp = Math.min(H - 1, y + 1);
      const row = y * W;
      const rowM = ym * W;
      const rowP = yp * W;

      for (let x = 0; x < W; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(W - 1, x + 1);
        const idx = row + x;

        const dHdx = (this.heightBuf[row + xp] - this.heightBuf[row + xm]) * 0.5;
        const ny = (this.heightBuf[rowP + x] - this.heightBuf[rowM + x]) * 0.5;
        const nx = -dHdx;

        const gain = 6.5;
        const pIdx = idx * 4;
        this.rgbaBuf[pIdx] = Math.round(Math.max(0, Math.min(255, this.alphaBuf[idx] * 255)));
        this.rgbaBuf[pIdx + 1] = Math.round(Math.max(0, Math.min(255, this.sdfBuf[idx] * 255)));
        this.rgbaBuf[pIdx + 2] = Math.round(
          Math.max(0, Math.min(255, (Math.max(-1, Math.min(1, nx * gain)) * 0.5 + 0.5) * 255))
        );
        this.rgbaBuf[pIdx + 3] = Math.round(
          Math.max(0, Math.min(255, (Math.max(-1, Math.min(1, ny * gain)) * 0.5 + 0.5) * 255))
        );
      }
    }

    if (this.gl && this.tex) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        W,
        H,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        this.rgbaBuf
      );
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    }

    return {
      width: Math.round(maxMeasuredW),
      height: Math.round(totalBlockH),
    };
  }

  public getCssBounds(bedW: number, bedH: number): SpecimenBoundsPx {
    if (bedW <= 0 || bedH <= 0) return this.lastBounds;
    const bedAsp = bedW / bedH;
    const texAsp = this.texW / this.texH;
    const scale = bedAsp >= texAsp ? bedH / this.texH : bedW / this.texW;
    return {
      width: Math.round(this.lastBounds.width * scale),
      height: Math.round(this.lastBounds.height * scale),
    };
  }

  private smoothPass(src: Float32Array, dst: Float32Array, W: number, H: number): void {
    for (let y = 0; y < H; y++) {
      const ym = Math.max(0, y - 1) * W;
      const y0 = y * W;
      const yp = Math.min(H - 1, y + 1) * W;
      for (let x = 0; x < W; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(W - 1, x + 1);
        dst[y0 + x] =
          (src[ym + xm] +
            2 * src[ym + x] +
            src[ym + xp] +
            2 * src[y0 + xm] +
            4 * src[y0 + x] +
            2 * src[y0 + xp] +
            src[yp + xm] +
            2 * src[yp + x] +
            src[yp + xp]) /
          16;
      }
    }
  }

  private edt1D(n: number): void {
    const f = this.edtF;
    const d = this.edtD;
    const v = this.edtV;
    const z = this.edtZ;

    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;

    for (let q = 1; q < n; q++) {
      let s = 0;
      while (k >= 0) {
        const r = v[k];
        s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r);
        if (s > z[k]) break;
        k--;
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }

    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      const dx = q - v[k];
      d[q] = dx * dx + f[v[k]];
    }
  }

  private computeEDT2D(grid: Float32Array, W: number, H: number): void {
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        this.edtF[y] = grid[y * W + x];
      }
      this.edt1D(H);
      for (let y = 0; y < H; y++) {
        grid[y * W + x] = this.edtD[y];
      }
    }
    for (let y = 0; y < H; y++) {
      const row = y * W;
      for (let x = 0; x < W; x++) {
        this.edtF[x] = grid[row + x];
      }
      this.edt1D(W);
      for (let x = 0; x < W; x++) {
        grid[row + x] = this.edtD[x];
      }
    }
  }

  public destroy(): void {
    if (!this.gl) return;
    if (this.tex) this.gl.deleteTexture(this.tex);
    destroyFullscreenProgram(this.gl, this.prog);
    releaseWebGLContext(this.gl);
    this.tex = null;
    this.prog = null;
    this.gl = null;
  }
}
