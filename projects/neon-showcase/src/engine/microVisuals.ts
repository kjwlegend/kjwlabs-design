import { appState, getSpectrum } from './state';

/**
 * GOOGLE NEON — Precision Interactive Mathematical Micro-Engines
 * 1. Tesseract4DEngine: Exact 4D Hypercube rotating through XW/YW/ZW/XY planes with stereographic 4D->3D->2D projection
 * 2. NeuralTreeEngine: Real-time Tree-of-Thought reasoning fractal with live branch pruning & golden convergence
 * 3. OscilloscopeEngine: Phase-space Lissajous & harmonic telemetry scope
 * 4. LatentWaveEngine: Interactive 2D discrete wave-equation optical field
 */

// ============================================================================
// 1. REAL-TIME 4D TESSERACT (HYPERCUBE) ENGINE
// ============================================================================
export class Tesseract4DEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private vertices4D: [number, number, number, number][] = [];
  private edges: [number, number][] = [];

  private angleXW = 0;
  private angleYW = 0;
  private angleZW = 0;
  private angleXY = 0;
  private dragVelX = 0;
  private dragVelY = 0;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private readoutEl: HTMLElement | null;

  constructor(canvas: HTMLCanvasElement, readoutEl: HTMLElement | null = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.readoutEl = readoutEl;

    // 16 vertices of a 4D hypercube
    for (let i = 0; i < 16; i++) {
      this.vertices4D.push([
        i & 1 ? 1 : -1,
        i & 2 ? 1 : -1,
        i & 4 ? 1 : -1,
        i & 8 ? 1 : -1,
      ]);
    }
    // 32 edges connecting vertices that differ in exactly 1 bit
    for (let i = 0; i < 16; i++) {
      for (let bit = 0; bit < 4; bit++) {
        const j = i ^ (1 << bit);
        if (j > i) this.edges.push([i, j]);
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragVelX = dx * 0.012;
      this.dragVelY = dy * 0.012;
      this.angleXW += this.dragVelX;
      this.angleYW += this.dragVelY;
    });
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  public render(rawDt: number): void {
    this.resize();
    const dt = Math.min(rawDt, 0.033) * appState.timeScale;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const spec = getSpectrum();

    if (!this.dragging) {
      this.angleXW += dt * 0.58 + this.dragVelX;
      this.angleYW += dt * 0.37 + this.dragVelY;
      this.angleZW += dt * 0.28;
      this.angleXY += dt * 0.21;
      this.dragVelX *= 0.92;
      this.dragVelY *= 0.92;
    }

    ctx.clearRect(0, 0, w, h);

    // Precompute trig for 4D rotations
    const cXW = Math.cos(this.angleXW), sXW = Math.sin(this.angleXW);
    const cYW = Math.cos(this.angleYW), sYW = Math.sin(this.angleYW);
    const cZW = Math.cos(this.angleZW), sZW = Math.sin(this.angleZW);
    const cXY = Math.cos(this.angleXY), sXY = Math.sin(this.angleXY);

    const scale = Math.min(w, h) * 0.64;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const proj: { x: number; y: number; depth: number; wCoord: number }[] = [];

    for (const v of this.vertices4D) {
      let [x, y, z, w4] = v;

      // XW rotation
      let nx = x * cXW - w4 * sXW;
      let nw = x * sXW + w4 * cXW;
      x = nx; w4 = nw;

      // YW rotation
      let ny = y * cYW - w4 * sYW;
      nw = y * sYW + w4 * cYW;
      y = ny; w4 = nw;

      // ZW rotation
      let nz = z * cZW - w4 * sZW;
      nw = z * sZW + w4 * cZW;
      z = nz; w4 = nw;

      // XY rotation
      nx = x * cXY - y * sXY;
      ny = x * sXY + y * cXY;
      x = nx; y = ny;

      // Stereographic 4D -> 3D projection
      const wDist = 2.85;
      const p4 = 1 / (wDist - w4);
      const x3 = x * p4;
      const y3 = y * p4;
      const z3 = z * p4;

      // Perspective 3D -> 2D projection
      const zDist = 2.4;
      const p3 = 1 / (zDist - z3);
      proj.push({
        x: cx + x3 * p3 * scale,
        y: cy + y3 * p3 * scale,
        depth: z3 + w4 * 0.5,
        wCoord: w4,
      });
    }

    // Draw 32 hypercube edges with W-dimension chromatic depth cueing
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [i, j] of this.edges) {
      const a = proj[i];
      const b = proj[j];
      const avgW = (a.wCoord + b.wCoord) * 0.5;
      const t = Math.max(0, Math.min(1, (avgW + 1.4) / 2.8));
      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, t > 0.5 ? spec.primaryHex : spec.accentHex);
      grad.addColorStop(1, t > 0.5 ? spec.secondaryHex : spec.deepHex);

      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.22 + t * 0.72;
      ctx.lineWidth = (0.9 + t * 1.9) * (w / 420);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Draw 16 luminous 4D vertices
    for (const p of proj) {
      const t = Math.max(0, Math.min(1, (p.wCoord + 1.4) / 2.8));
      const r = (2.2 + t * 3.8) * (w / 420);
      ctx.fillStyle = t > 0.55 ? '#FFFFFF' : spec.accentHex;
      ctx.globalAlpha = 0.35 + t * 0.65;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.readoutEl) {
      this.readoutEl.textContent = `XW ${(this.angleXW % 6.28).toFixed(2)} · YW ${(this.angleYW % 6.28).toFixed(2)} · 16V / 32E`;
    }
  }
}

// ============================================================================
// 2. LIVE TREE-OF-THOUGHT NEURAL REASONING ENGINE
// ============================================================================
export type ReasoningMode = 'flash' | 'deep' | 'xhigh';

interface ThoughtNode {
  id: number;
  parent: number | null;
  depth: number;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  score: number;
  state: 'growing' | 'active' | 'pruned' | 'optimal';
  bornAt: number;
  children: number[];
}

export class NeuralTreeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private nodes: ThoughtNode[] = [];
  private mode: ReasoningMode = 'xhigh';
  private simTime = 0;
  private cycleTime = 0;
  private statsEl: HTMLElement | null;

  constructor(canvas: HTMLCanvasElement, statsEl: HTMLElement | null = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.statsEl = statsEl;
    this.regenerate('xhigh');
  }

  public regenerate(mode?: ReasoningMode): void {
    if (mode) this.mode = mode;
    this.cycleTime = 0;
    this.nodes = [];

    const maxDepth = this.mode === 'flash' ? 3 : this.mode === 'deep' ? 5 : 6;
    const branchFactor = this.mode === 'flash' ? 2 : this.mode === 'deep' ? 2 : 3;

    // Root prompt node on left
    const root: ThoughtNode = {
      id: 0,
      parent: null,
      depth: 0,
      x: 0.08,
      y: 0.5,
      score: 1.0,
      state: 'optimal',
      bornAt: 0,
      children: [],
    };
    this.nodes.push(root);

    let queue: ThoughtNode[] = [root];
    const maxNodes = this.mode === 'flash' ? 18 : this.mode === 'deep' ? 46 : 92;

    while (queue.length > 0 && this.nodes.length < maxNodes) {
      const parent = queue.shift()!;
      if (parent.depth >= maxDepth) continue;

      const count = parent.depth === 0 ? branchFactor : Math.max(1, branchFactor - (Math.random() < 0.45 ? 1 : 0));
      const spreadY = 0.42 / Math.pow(1.48, parent.depth);

      for (let i = 0; i < count && this.nodes.length < maxNodes; i++) {
        const offset = count === 1 ? (Math.random() - 0.5) * spreadY : ((i / (count - 1)) - 0.5) * 2 * spreadY;
        const nx = Math.min(0.93, 0.08 + ((parent.depth + 1) / maxDepth) * 0.84 + (Math.random() - 0.5) * 0.03);
        const ny = Math.max(0.08, Math.min(0.92, parent.y + offset + (Math.random() - 0.5) * 0.04));
        const score = Math.max(0.05, Math.min(0.99, parent.score * (0.68 + Math.random() * 0.45)));

        const child: ThoughtNode = {
          id: this.nodes.length,
          parent: parent.id,
          depth: parent.depth + 1,
          x: nx,
          y: ny,
          score,
          state: 'active',
          bornAt: (parent.depth + 1) * 0.24 + Math.random() * 0.14,
          children: [],
        };
        parent.children.push(child.id);
        this.nodes.push(child);
        queue.push(child);
      }
    }

    // Identify best leaf and mark optimal convergence path vs pruned branches
    let bestLeaf = this.nodes[0];
    for (const n of this.nodes) {
      if (n.depth === maxDepth && n.score > bestLeaf.score) bestLeaf = n;
      else if (n.depth > bestLeaf.depth && bestLeaf.depth < maxDepth) bestLeaf = n;
    }

    const optimalSet = new Set<number>();
    let curr: ThoughtNode | undefined = bestLeaf;
    while (curr) {
      optimalSet.add(curr.id);
      curr = curr.parent !== null ? this.nodes[curr.parent] : undefined;
    }

    for (const n of this.nodes) {
      if (optimalSet.has(n.id)) n.state = 'optimal';
      else if (n.score < 0.52 || Math.random() < 0.55) n.state = 'pruned';
      else n.state = 'active';
    }
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  public render(rawDt: number): void {
    this.resize();
    const dt = Math.min(rawDt, 0.033) * appState.timeScale;
    this.simTime += dt;
    this.cycleTime += dt;

    // Auto-evolve every 7.5 seconds so the reasoning arena feels continuously alive
    if (this.cycleTime > 7.5) {
      this.regenerate();
    }

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const dpr = w / Math.max(1, this.canvas.getBoundingClientRect().width || w);
    const spec = getSpectrum();

    ctx.clearRect(0, 0, w, h);

    // Subtle vertical reasoning-depth columns
    const maxD = this.mode === 'flash' ? 3 : this.mode === 'deep' ? 5 : 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let d = 0; d <= maxD; d++) {
      const lx = (0.08 + (d / maxD) * 0.84) * w;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h);
      ctx.stroke();
    }

    let visibleCount = 0;
    let prunedCount = 0;

    // Draw Bezier reasoning pathways
    ctx.save();
    for (const node of this.nodes) {
      if (node.parent === null) continue;
      const age = this.cycleTime - node.bornAt;
      if (age <= 0) continue;
      visibleCount++;

      const parent = this.nodes[node.parent];
      const growth = Math.min(1, age * 3.8);
      const px = parent.x * w;
      const py = parent.y * h;
      const nx = (parent.x + (node.x - parent.x) * growth) * w;
      const ny = (parent.y + (node.y - parent.y) * growth) * h;
      const midX = (px + nx) * 0.5;

      const isOptimal = node.state === 'optimal' && this.cycleTime > 1.85;
      const isPruned = node.state === 'pruned' && this.cycleTime > node.bornAt + 0.75;
      if (isPruned) prunedCount++;

      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.bezierCurveTo(midX, py, midX, ny, nx, ny);

      if (isOptimal) {
        ctx.strokeStyle = spec.secondaryHex;
        ctx.shadowColor = spec.primaryHex;
        ctx.shadowBlur = 14 * dpr;
        ctx.lineWidth = 2.4 * dpr;
        ctx.globalAlpha = 0.95;
      } else if (isPruned) {
        ctx.strokeStyle = spec.primaryHex;
        ctx.shadowBlur = 0;
        ctx.lineWidth = 0.85 * dpr;
        ctx.globalAlpha = 0.16;
      } else {
        ctx.strokeStyle = spec.accentHex;
        ctx.shadowBlur = 4 * dpr;
        ctx.shadowColor = spec.accentHex;
        ctx.lineWidth = 1.2 * dpr;
        ctx.globalAlpha = 0.45;
      }
      ctx.stroke();

      // Traveling optical photon pulse along optimal solution chain
      if (isOptimal && growth >= 1) {
        const pulseT = (this.simTime * 1.4 - node.depth * 0.25) % 1;
        if (pulseT > 0 && pulseT < 1) {
          const it = 1 - pulseT;
          // Cubic bezier evaluation
          const bx = it * it * it * px + 3 * it * it * pulseT * midX + 3 * it * pulseT * pulseT * midX + pulseT * pulseT * pulseT * nx;
          const by = it * it * it * py + 3 * it * it * pulseT * py + 3 * it * pulseT * pulseT * ny + pulseT * pulseT * pulseT * ny;
          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = 0.95;
          ctx.beginPath();
          ctx.arc(bx, by, 3.0 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Draw reasoning nodes
    ctx.shadowBlur = 0;
    for (const node of this.nodes) {
      if (this.cycleTime < node.bornAt) continue;
      const nx = node.x * w;
      const ny = node.y * h;
      const isOptimal = node.state === 'optimal' && this.cycleTime > 1.85;
      const isPruned = node.state === 'pruned' && this.cycleTime > node.bornAt + 0.75;

      ctx.beginPath();
      const rad = (isOptimal ? 4.2 : isPruned ? 1.8 : 2.6) * dpr;
      ctx.arc(nx, ny, rad, 0, Math.PI * 2);
      ctx.fillStyle = isOptimal ? '#FFFFFF' : isPruned ? spec.primaryHex : spec.accentHex;
      ctx.globalAlpha = isOptimal ? 1 : isPruned ? 0.25 : 0.78;
      ctx.fill();
    }
    ctx.restore();

    if (this.statsEl) {
      const modeLabel = this.mode === 'flash' ? 'FLASH · 3-PLY' : this.mode === 'deep' ? 'DEEP · 5-PLY' : 'NEON XHIGH · 6-PLY';
      this.statsEl.textContent = `${modeLabel} · ${visibleCount} PATHS · ${prunedCount} PRUNED`;
    }
  }
}

// ============================================================================
// 3. PHASE-SPACE SPECTRAL OSCILLOSCOPE
// ============================================================================
export class OscilloscopeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private simTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  public render(rawDt: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    this.simTime += Math.min(rawDt, 0.033) * appState.timeScale;
    const ctx = this.ctx;
    const spec = getSpectrum();

    ctx.clearRect(0, 0, w, h);

    // Subtle oscilloscope reticle
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();

    const t = this.simTime;
    const amp = h * (0.28 + appState.audio.bass * 0.22);

    // 3 phase-shifted harmonic carriers
    const layers = [
      { col: spec.primaryHex, freq: 3.0, speed: 2.6, alpha: 0.9, lw: 2.0 },
      { col: spec.accentHex, freq: 5.0, speed: -1.9, alpha: 0.72, lw: 1.5 },
      { col: spec.secondaryHex, freq: 2.0, speed: 1.4, alpha: 0.45, lw: 1.1 },
    ];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const layer of layers) {
      ctx.beginPath();
      ctx.strokeStyle = layer.col;
      ctx.globalAlpha = layer.alpha;
      ctx.lineWidth = layer.lw * dpr;

      for (let i = 0; i <= 96; i++) {
        const u = i / 96;
        const x = u * w;
        const env = Math.sin(u * Math.PI);
        const y =
          h * 0.5 +
          Math.sin(u * Math.PI * layer.freq * 2 + t * layer.speed) *
            Math.cos(u * Math.PI * 3.0 - t * 1.1 + appState.pointer.nx * 3.0) *
            amp *
            env;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ============================================================================
// 4. INTERACTIVE 2D DISCRETE WAVE-EQUATION LATENT MATRIX
// ============================================================================
export class LatentWaveEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cols = 22;
  private rows = 12;
  private curr: Float32Array;
  private prev: Float32Array;
  private simTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.curr = new Float32Array(this.cols * this.rows);
    this.prev = new Float32Array(this.cols * this.rows);

    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const gx = Math.floor(((e.clientX - rect.left) / Math.max(1, rect.width)) * this.cols);
      const gy = Math.floor(((e.clientY - rect.top) / Math.max(1, rect.height)) * this.rows);
      if (gx > 0 && gx < this.cols - 1 && gy > 0 && gy < this.rows - 1) {
        this.curr[gy * this.cols + gx] = 1.65;
      }
    });
  }

  public render(rawDt: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    this.simTime += Math.min(rawDt, 0.033) * appState.timeScale;

    // Periodic quantum droplet excitation
    if (Math.random() < 0.055) {
      const rx = 2 + ((Math.random() * (this.cols - 4)) | 0);
      const ry = 2 + ((Math.random() * (this.rows - 4)) | 0);
      this.curr[ry * this.cols + rx] = 1.4;
    }

    // Discrete 2D wave PDE step
    const next = new Float32Array(this.cols * this.rows);
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        const idx = y * this.cols + x;
        const avg =
          (this.curr[idx - 1] +
            this.curr[idx + 1] +
            this.curr[idx - this.cols] +
            this.curr[idx + this.cols]) *
          0.5;
        next[idx] = (avg - this.prev[idx]) * 0.94;
      }
    }
    this.prev = this.curr;
    this.curr = next;

    const ctx = this.ctx;
    const spec = getSpectrum();
    ctx.clearRect(0, 0, w, h);

    const cellW = w / this.cols;
    const cellH = h / this.rows;

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const val = this.curr[y * this.cols + x];
        const mag = Math.min(1, Math.abs(val));
        const cx = (x + 0.5) * cellW;
        const cy = (y + 0.5) * cellH;
        const rad = (1.6 + mag * 5.2) * dpr;

        ctx.fillStyle = val >= 0 ? spec.accentHex : spec.primaryHex;
        ctx.globalAlpha = 0.16 + mag * 0.84;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
