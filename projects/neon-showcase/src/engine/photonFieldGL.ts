import { appState, getSpectrum } from './state';

/**
 * GOOGLE NEON — 32,768-Particle GPU Quantum Photon Swarm
 * Pure WebGL2 vertex-shader morphing, 3D orbital spring inertia,
 * real-time arbitrary text-to-3D-pointcloud crystallization,
 * cursor gravity-well vortex & chromatic bokeh dispersion.
 */

export type PhotonFormation = 'text' | 'orbital' | 'torus' | 'galaxy';

const PARTICLE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aStart;
layout(location = 1) in vec3 aTarget;
layout(location = 2) in vec3 aSeed; // x: phase, y: size, z: colorMix

uniform mat4 uProjView;
uniform float uTime;
uniform float uMorph;        // 0..1 smooth transition
uniform vec3 uCursor3D;      // cursor ray target in local 3D space
uniform float uCursorActive; // 0..1
uniform float uGravity;      // 0..1 black-hole hold
uniform float uAudioBass;
uniform float uShockwave;
uniform float uDpr;

out float vColorMix;
out float vAlpha;
out float vDepth;
out float vHot;

mat2 rot2(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  // Per-particle staggered ease so morphing ripples like a quantum wave
  float stagger = aSeed.x * 0.28;
  float m = clamp((uMorph * 1.28 - stagger), 0.0, 1.0);
  // Cubic smoothstep + slight elastic overshoot
  float ease = m * m * (3.0 - 2.0 * m);
  float midSwirl = sin(ease * 3.14159265);

  vec3 pos = mix(aStart, aTarget, ease);

  // Helical quantum swirl during transition
  float swirlAngle = midSwirl * (1.8 + aSeed.x * 2.4);
  pos.xz = rot2(swirlAngle) * pos.xz;
  pos.y += midSwirl * sin(aSeed.x * 25.0 + uTime * 3.0) * 0.35;

  // Ambient living harmonic drift (subtle so crystallized typography remains razor-legible)
  float t = uTime * (0.6 + aSeed.x * 0.4);
  pos.x += sin(t + aSeed.y * 12.0 + pos.y * 1.6) * 0.014;
  pos.y += cos(t * 0.9 + aSeed.z * 14.0 + pos.x * 1.4) * 0.014;
  pos.z += sin(t * 1.1 + aSeed.x * 16.0) * 0.018;

  // Audio bass breath
  pos *= 1.0 + uAudioBass * 0.12 * (0.5 + aSeed.y);

  // Interactive 3D Cursor Repulsion / Singularity Attractor
  float hot = 0.0;
  if (uCursorActive > 0.01) {
    vec3 toC = pos - uCursor3D;
    float dist = length(toC) + 0.001;
    float radius = 1.15 + uGravity * 1.3;
    if (dist < radius) {
      float falloff = pow(1.0 - dist / radius, 2.0) * uCursorActive;
      vec3 dir = toC / dist;
      if (uGravity > 0.05) {
        // Pull into swirling accretion disk around singularity
        vec3 tangent = normalize(cross(dir, vec3(0.0, 0.0, 1.0)) + vec3(0.001));
        pos -= dir * falloff * uGravity * 1.15;
        pos += tangent * falloff * uGravity * 0.58;
        hot = falloff * uGravity;
      } else {
        // Crisp magnetic repulsion + curl deflection
        vec3 tangent = normalize(cross(dir, vec3(0.0, 1.0, 0.2)) + vec3(0.001));
        pos += (dir * 0.55 + tangent * 0.24) * falloff;
        hot = falloff * 0.75;
      }
    }
  }

  // Supernova radial expansion pulse
  if (uShockwave > 0.01) {
    vec3 outDir = normalize(pos + vec3(0.001));
    pos += outDir * sin(uShockwave * 3.14159) * 0.65 * (0.4 + aSeed.x);
    hot = max(hot, uShockwave * 0.85);
  }

  vec4 clip = uProjView * vec4(pos, 1.0);
  gl_Position = clip;

  float depth = max(0.6, clip.w);
  float baseSize = (1.35 + aSeed.y * 2.25 + hot * 3.8 + midSwirl * 1.2) * uDpr;
  gl_PointSize = clamp(baseSize * (3.1 / depth), 1.2, 13.0);

  vColorMix = aSeed.z;
  vDepth = clamp((depth - 1.4) / 4.2, 0.0, 1.0);
  vAlpha = (0.42 + 0.44 * (1.0 - vDepth)) * (0.88 + 0.12 * sin(uTime * 2.5 + aSeed.x * 30.0));
  vHot = hot;
}
`;

const PARTICLE_FRAG = `#version 300 es
precision highp float;

in float vColorMix;
in float vAlpha;
in float vDepth;
in float vHot;

uniform vec3 uColPrimary;
uniform vec3 uColSecondary;
uniform vec3 uColAccent;

out vec4 fragColor;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;

  // Crisp glowing photon core with soft optical halo
  float core = exp(-r * r * 26.0);
  float halo = exp(-r * r * 7.5) * 0.52;
  float intensity = core + halo;

  // 3-stop spectral palette across particle population
  vec3 col;
  if (vColorMix < 0.5) {
    col = mix(uColPrimary, uColSecondary, vColorMix * 2.0);
  } else {
    col = mix(uColSecondary, uColAccent, (vColorMix - 0.5) * 2.0);
  }
  // Incandescent white-hot center on excited particles
  col = mix(col, vec3(1.0, 0.98, 0.96), clamp(core * 0.55 + vHot * 0.72, 0.0, 1.0));

  float alpha = intensity * vAlpha * (0.72 + vHot * 0.55);
  fragColor = vec4(col * alpha, alpha);
}
`;

const LINE_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in float aAlpha;
uniform mat4 uProjView;
out float vLineAlpha;
void main() {
  gl_Position = uProjView * vec4(aPos, 1.0);
  vLineAlpha = aAlpha;
}
`;

const LINE_FRAG = `#version 300 es
precision highp float;
in float vLineAlpha;
uniform vec3 uColAccent;
uniform vec3 uColPrimary;
out vec4 fragColor;
void main() {
  vec3 c = mix(uColPrimary, uColAccent, 0.55);
  fragColor = vec4(c * vLineAlpha, vLineAlpha);
}
`;

function perspectiveMatrix(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function multiplyMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function viewOrbitMatrix(rotX: number, rotY: number, dist: number): Float32Array {
  const cx = Math.cos(rotX), sx = Math.sin(rotX);
  const cy = Math.cos(rotY), sy = Math.sin(rotY);

  const rx = new Float32Array([
    1, 0, 0, 0,
    0, cx, sx, 0,
    0, -sx, cx, 0,
    0, 0, 0, 1,
  ]);
  const ry = new Float32Array([
    cy, 0, -sy, 0,
    0, 1, 0, 0,
    sy, 0, cy, 0,
    0, 0, 0, 1,
  ]);
  const tr = new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, -dist, 1,
  ]);
  return multiplyMat4(tr, multiplyMat4(rx, ry));
}

export class PhotonFieldEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private count = 32768;

  private particleProg: WebGLProgram | null = null;
  private lineProg: WebGLProgram | null = null;
  private pUniforms: Record<string, WebGLUniformLocation | null> = {};
  private lUniforms: Record<string, WebGLUniformLocation | null> = {};

  private vao: WebGLVertexArrayObject | null = null;
  private startBuf: WebGLBuffer | null = null;
  private targetBuf: WebGLBuffer | null = null;
  private seedBuf: WebGLBuffer | null = null;

  private lineVao: WebGLVertexArrayObject | null = null;
  private lineBuf: WebGLBuffer | null = null;
  private lineVertexCount = 0;

  private currentPositions: Float32Array;
  private targetPositions: Float32Array;
  private morphProgress = 1.0;
  private formation: PhotonFormation = 'text';
  private customText = 'NEON';

  // Orbit camera spring physics
  private rotY = 0;
  private rotX = 0.08;
  private targetRotY = 0;
  private targetRotX = 0.08;
  private isDragging = false;
  private dragLastX = 0;
  private dragLastY = 0;
  private hoverLocal = { x: 0, y: 0, active: 0 };
  private simTime = 0;
  private visible = true;

  private colors = {
    primary: [1.0, 0.239, 0.122],
    secondary: [1.0, 0.722, 0.0],
    accent: [0.0, 0.898, 1.0],
  };

  constructor(canvas: HTMLCanvasElement, count = 32768) {
    this.canvas = canvas;
    this.count = count;
    this.currentPositions = new Float32Array(this.count * 3);
    this.targetPositions = new Float32Array(this.count * 3);
    this.init();
  }

  private init(): void {
    const gl = this.canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return;
    this.gl = gl;

    this.particleProg = this.buildProgram(PARTICLE_VERT, PARTICLE_FRAG);
    this.lineProg = this.buildProgram(LINE_VERT, LINE_FRAG);
    if (!this.particleProg || !this.lineProg) return;

    const pNames = [
      'uProjView', 'uTime', 'uMorph', 'uCursor3D', 'uCursorActive',
      'uGravity', 'uAudioBass', 'uShockwave', 'uDpr',
      'uColPrimary', 'uColSecondary', 'uColAccent',
    ];
    for (const n of pNames) this.pUniforms[n] = gl.getUniformLocation(this.particleProg, n);
    this.lUniforms.uProjView = gl.getUniformLocation(this.lineProg, 'uProjView');
    this.lUniforms.uColAccent = gl.getUniformLocation(this.lineProg, 'uColAccent');
    this.lUniforms.uColPrimary = gl.getUniformLocation(this.lineProg, 'uColPrimary');

    // Deterministic per-particle random seeds
    const seeds = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      seeds[i * 3 + 0] = Math.random();
      seeds[i * 3 + 1] = Math.pow(Math.random(), 1.8);
      seeds[i * 3 + 2] = Math.random();
    }

    // Start immediately crystallized as razor-sharp 3D "NEON" (re-samples cleanly once webfonts finish loading)
    const initText = this.generateTextCloud('NEON');
    this.currentPositions.set(initText);
    this.targetPositions.set(initText);
    this.morphProgress = 1.0;

    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (this.formation === 'text' && this.customText === 'NEON') {
          const crisp = this.generateTextCloud('NEON');
          this.currentPositions.set(crisp);
          this.targetPositions.set(crisp);
          if (this.gl && this.startBuf && this.targetBuf) {
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.startBuf);
            this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.currentPositions);
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.targetBuf);
            this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.targetPositions);
            this.rebuildAttentionLines(crisp);
          }
        }
      });
    }

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    this.startBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.startBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.currentPositions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    this.targetBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.targetBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.targetPositions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    this.seedBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.seedBuf);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

    // Setup 3D Attention Constellation lines
    this.lineVao = gl.createVertexArray();
    gl.bindVertexArray(this.lineVao);
    this.lineBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    this.rebuildAttentionLines(initText);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);

    gl.bindVertexArray(null);

    this.bindInteractions();
    this.resize();
  }

  private buildProgram(vsSrc: string, fsSrc: string): WebGLProgram | null {
    const gl = this.gl!;
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('[PhotonField Shader Error]', gl.getShaderInfoLog(sh));
      }
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[PhotonField Link Error]', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  private bindInteractions(): void {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      this.hoverLocal.x = nx * 2.2;
      this.hoverLocal.y = ny * 1.45;
      this.hoverLocal.active = 1;

      if (this.isDragging) {
        const dx = e.clientX - this.dragLastX;
        const dy = e.clientY - this.dragLastY;
        this.dragLastX = e.clientX;
        this.dragLastY = e.clientY;
        this.targetRotY += dx * 0.007;
        this.targetRotX = Math.max(-1.05, Math.min(1.05, this.targetRotX + dy * 0.006));
      }
    });
    el.addEventListener('pointerleave', () => {
      this.hoverLocal.active = 0;
    });
  }

  public setVisible(v: boolean): void {
    this.visible = v;
  }

  public setFormation(type: PhotonFormation, text?: string): void {
    this.formation = type;
    if (text !== undefined && text.trim().length > 0) {
      this.customText = text.trim().slice(0, 18);
    }
    let next: Float32Array;
    if (type === 'text') next = this.generateTextCloud(this.customText);
    else if (type === 'orbital') next = this.generateOrbital();
    else if (type === 'torus') next = this.generateHyperTorus();
    else next = this.generateContextGalaxy();

    this.commitMorph(next);
  }

  public crystallizeText(text: string): void {
    const clean = text.trim() || 'NEON';
    this.customText = clean.slice(0, 18);
    this.formation = 'text';
    this.commitMorph(this.generateTextCloud(this.customText));
  }

  private commitMorph(nextTarget: Float32Array): void {
    if (!this.gl || !this.startBuf || !this.targetBuf) return;
    // Snapshot interpolated current positions so rapid transitions never pop!
    const m = Math.min(1, Math.max(0, this.morphProgress));
    const ease = m * m * (3 - 2 * m);
    for (let i = 0; i < this.currentPositions.length; i++) {
      this.currentPositions[i] =
        this.currentPositions[i] + (this.targetPositions[i] - this.currentPositions[i]) * ease;
    }
    this.targetPositions.set(nextTarget);
    this.morphProgress = 0.0;

    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.startBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.currentPositions);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.targetBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.targetPositions);

    this.rebuildAttentionLines(nextTarget);
  }

  private rebuildAttentionLines(pts: Float32Array): void {
    if (!this.gl || !this.lineBuf) return;
    // Sample 72 anchor nodes across the formation and connect nearby synaptic attention pathways
    const anchors: [number, number, number][] = [];
    const stride = Math.floor(this.count / 72);
    for (let i = 0; i < 72; i++) {
      const idx = (i * stride) * 3;
      anchors.push([pts[idx], pts[idx + 1], pts[idx + 2]]);
    }
    const lineData: number[] = [];
    for (let i = 0; i < anchors.length; i++) {
      let links = 0;
      for (let j = i + 1; j < anchors.length && links < 3; j++) {
        const dx = anchors[i][0] - anchors[j][0];
        const dy = anchors[i][1] - anchors[j][1];
        const dz = anchors[i][2] - anchors[j][2];
        const d = Math.hypot(dx, dy, dz);
        if (d > 0.25 && d < 1.18) {
          const alpha = (1.0 - d / 1.18) * 0.28;
          lineData.push(anchors[i][0], anchors[i][1], anchors[i][2], alpha);
          lineData.push(anchors[j][0], anchors[j][1], anchors[j][2], alpha);
          links++;
        }
      }
    }
    this.lineVertexCount = lineData.length / 4;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineData), gl.DYNAMIC_DRAW);
  }

  /** Samples arbitrary text (Latin / CJK / Symbols) into a crisp monumental 3D particle cloud */
  private generateTextCloud(rawText: string): Float32Array {
    const out = new Float32Array(this.count * 3);
    const off = document.createElement('canvas');
    const w = 1400;
    const h = 420;
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    const text = rawText.trim().toUpperCase() || 'NEON';
    const fontFamily = '"Space Grotesk", -apple-system, BlinkMacSystemFont, sans-serif';
    // Dynamically measure and fit ANY word length with guaranteed side margins (zero clipping!)
    let fontSize = 260;
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    const maxTextWidth = w - 160;
    const measured = ctx.measureText(text).width;
    if (measured > maxTextWidth) {
      fontSize = Math.max(54, Math.floor((fontSize * maxTextWidth) / measured));
    }
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(text, w / 2, h / 2, maxTextWidth);

    const img = ctx.getImageData(0, 0, w, h).data;
    const lit: [number, number][] = [];
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        if (img[(y * w + x) * 4 + 3] > 150) {
          lit.push([x, y]);
        }
      }
    }

    if (lit.length === 0) return this.generateOrbital();

    const scale = 5.4 / w;
    for (let i = 0; i < this.count; i++) {
      // Reserve 7% particles for a delicate orbiting electron ring around the monumental text
      if (i > this.count * 0.93) {
        const theta = Math.random() * Math.PI * 2;
        const r = 2.35 + Math.random() * 0.55;
        const tilt = i % 2 === 0 ? 0.34 : -0.34;
        out[i * 3 + 0] = Math.cos(theta) * r;
        out[i * 3 + 1] = Math.sin(theta) * r * Math.sin(tilt);
        out[i * 3 + 2] = Math.sin(theta) * r * Math.cos(tilt);
      } else {
        const pick = lit[(Math.random() * lit.length) | 0];
        const jitterX = (Math.random() - 0.5) * 1.0;
        const jitterY = (Math.random() - 0.5) * 1.0;
        out[i * 3 + 0] = (pick[0] - w / 2 + jitterX) * scale;
        out[i * 3 + 1] = -(pick[1] - h / 2 + jitterY) * scale;
        out[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
      }
    }
    return out;
  }

  /** Quantum Neon-10 (1s² 2s² 2p⁶) 3-axis p-orbital lobes + nucleus */
  private generateOrbital(): Float32Array {
    const out = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      const rSel = Math.random();
      let x = 0, y = 0, z = 0;
      if (rSel < 0.18) {
        // Dense 1s/2s nucleus core
        const u = Math.random();
        const v = Math.random();
        const theta = u * 2 * Math.PI;
        const phi = Math.acos(2 * v - 1);
        const rad = Math.pow(Math.random(), 0.55) * 0.42;
        x = rad * Math.sin(phi) * Math.cos(theta);
        y = rad * Math.sin(phi) * Math.sin(theta);
        z = rad * Math.cos(phi);
      } else if (rSel < 0.84) {
        // 3 orthogonal 2p dumbbell orbitals (px, py, pz)
        const axis = i % 3;
        const sign = Math.random() < 0.5 ? 1 : -1;
        const theta = Math.random() * Math.PI * 2;
        const u = Math.random();
        const lobeDist = 0.25 + Math.pow(u, 0.72) * 1.45;
        const lobeWidth = Math.sin(u * Math.PI) * 0.52 * Math.sqrt(Math.random());
        const a = sign * lobeDist;
        const b = Math.cos(theta) * lobeWidth;
        const c = Math.sin(theta) * lobeWidth;
        if (axis === 0) { x = a; y = b; z = c; }
        else if (axis === 1) { x = b; y = a; z = c; }
        else { x = b; y = c; z = a; }
      } else {
        // Quantized Bohr outer electron shell rings
        const ring = i % 3;
        const t = Math.random() * Math.PI * 2;
        const rad = 1.62 + (Math.random() - 0.5) * 0.08;
        if (ring === 0) { x = Math.cos(t) * rad; y = Math.sin(t) * rad * 0.35; z = Math.sin(t) * rad * 0.94; }
        else if (ring === 1) { x = Math.cos(t) * rad * 0.85; y = Math.sin(t) * rad; z = Math.cos(t) * rad * 0.52; }
        else { x = Math.sin(t) * rad * 0.5; y = Math.cos(t) * rad * 0.86; z = Math.sin(t) * rad; }
      }
      out[i * 3 + 0] = x;
      out[i * 3 + 1] = y;
      out[i * 3 + 2] = z;
    }
    return out;
  }

  /** Twisted (3, 5) Neural Hyper-Torus Knot */
  private generateHyperTorus(): Float32Array {
    const out = new Float32Array(this.count * 3);
    const p = 3, q = 5;
    for (let i = 0; i < this.count; i++) {
      const t = (i / this.count) * Math.PI * 2 * 14 + Math.random() * 0.08;
      const r = 1.05 + 0.42 * Math.cos(q * t);
      const cx = r * Math.cos(p * t);
      const cy = r * Math.sin(p * t);
      const cz = 0.48 * Math.sin(q * t);
      // Volumetric tube cross-section
      const a = Math.random() * Math.PI * 2;
      const tubeR = Math.pow(Math.random(), 0.5) * 0.16;
      out[i * 3 + 0] = cx + Math.cos(a) * tubeR;
      out[i * 3 + 1] = cy + Math.sin(a) * tubeR;
      out[i * 3 + 2] = cz + Math.cos(a + t) * tubeR;
    }
    return out;
  }

  /** 10M-Token Context Logarithmic Double-Helix Galaxy Vortex */
  private generateContextGalaxy(): Float32Array {
    const out = new Float32Array(this.count * 3);
    const arms = 5;
    for (let i = 0; i < this.count; i++) {
      const arm = i % arms;
      const radius = Math.pow(Math.random(), 0.65) * 2.15;
      const spin = radius * 2.7;
      const branchAngle = (arm / arms) * Math.PI * 2;
      const spread = (Math.random() - 0.5) * (0.28 + radius * 0.22);
      const angle = branchAngle + spin + spread;
      const y = (Math.random() - 0.5) * (0.55 / (0.35 + radius)) + Math.sin(radius * 4.0) * 0.14;
      out[i * 3 + 0] = Math.cos(angle) * radius;
      out[i * 3 + 1] = y;
      out[i * 3 + 2] = Math.sin(angle) * radius;
    }
    return out;
  }

  public resize(): void {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  public render(rawDt: number): void {
    if (!this.gl || !this.particleProg || !this.lineProg || !this.visible) return;
    this.resize();
    const gl = this.gl;
    const dt = Math.min(rawDt, 0.033) * appState.timeScale;
    this.simTime += dt;

    if (this.morphProgress < 1.0) {
      this.morphProgress = Math.min(1.0, this.morphProgress + rawDt * 1.65);
    }

    // Smooth auto-orbit when not dragging
    if (!this.isDragging) {
      const autoSpeed = this.formation === 'text' ? 0.14 : 0.26;
      if (this.formation === 'text') {
        this.targetRotY = Math.sin(this.simTime * 0.42) * 0.16;
        this.targetRotX = 0.03 + Math.cos(this.simTime * 0.32) * 0.05;
      } else {
        this.targetRotY += dt * autoSpeed;
      }
    }
    this.rotY += (this.targetRotY - this.rotY) * Math.min(1, rawDt * 6.0);
    this.rotX += (this.targetRotX - this.rotX) * Math.min(1, rawDt * 6.0);

    // Lerp spectrum palette
    const spec = getSpectrum();
    const lr = Math.min(1, rawDt * 4.5);
    for (let i = 0; i < 3; i++) {
      this.colors.primary[i] += (spec.primaryRGB[i] - this.colors.primary[i]) * lr;
      this.colors.secondary[i] += (spec.secondaryRGB[i] - this.colors.secondary[i]) * lr;
      this.colors.accent[i] += (spec.accentRGB[i] - this.colors.accent[i]) * lr;
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspectiveMatrix(Math.PI / 3.4, aspect, 0.1, 30.0);
    const view = viewOrbitMatrix(this.rotX, this.rotY, 3.65);
    const projView = multiplyMat4(proj, view);

    // Draw subtle 3D attention constellation lines first
    if (this.lineVertexCount > 0 && this.morphProgress > 0.45) {
      gl.useProgram(this.lineProg);
      gl.uniformMatrix4fv(this.lUniforms.uProjView, false, projView);
      gl.uniform3fv(this.lUniforms.uColPrimary, this.colors.primary);
      gl.uniform3fv(this.lUniforms.uColAccent, this.colors.accent);
      gl.bindVertexArray(this.lineVao);
      gl.drawArrays(gl.LINES, 0, this.lineVertexCount);
    }

    // Draw 32,768 quantum photon particles
    gl.useProgram(this.particleProg);
    gl.uniformMatrix4fv(this.pUniforms.uProjView, false, projView);
    gl.uniform1f(this.pUniforms.uTime, this.simTime);
    gl.uniform1f(this.pUniforms.uMorph, this.morphProgress);
    // Transform cursor hover back into approximate local 3D plane
    const cosY = Math.cos(-this.rotY);
    const sinY = Math.sin(-this.rotY);
    const cx = this.hoverLocal.x * cosY;
    const cz = this.hoverLocal.x * sinY;
    gl.uniform3f(this.pUniforms.uCursor3D, cx, this.hoverLocal.y, cz);
    gl.uniform1f(this.pUniforms.uCursorActive, this.hoverLocal.active);
    gl.uniform1f(this.pUniforms.uGravity, appState.gravityHold);
    gl.uniform1f(this.pUniforms.uAudioBass, appState.audio.bass);
    gl.uniform1f(this.pUniforms.uShockwave, appState.shockwave);
    gl.uniform1f(this.pUniforms.uDpr, Math.min(window.devicePixelRatio || 1, 2));
    gl.uniform3fv(this.pUniforms.uColPrimary, this.colors.primary);
    gl.uniform3fv(this.pUniforms.uColSecondary, this.colors.secondary);
    gl.uniform3fv(this.pUniforms.uColAccent, this.colors.accent);

    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
  }
}
