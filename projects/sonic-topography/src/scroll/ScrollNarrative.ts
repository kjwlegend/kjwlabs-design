import { PRODUCT_STORY } from '../content/productStory.ts';
import { clamp, lerp, smoothstep } from '../math/mat4.ts';
import type { ActDescriptor, CameraKeyframe } from '../types.ts';

export interface NarrativeFrame {
  /** Continuous act coordinate in [0, 4] */
  progress: number;
  /** Closest active act index 0..4 */
  activeActIndex: number;
  /** Normalized 0..1 total page scroll */
  pageScrollNorm: number;
  epochWeights: [number, number, number, number];
  camera: CameraKeyframe;
  contourDensity: number;
  act5Dim: number;
  accentRgb: [number, number, number];
  bgRgb: [number, number, number];
  navPolarity: 'light' | 'dark';
}

/**
 * Measures DOM section geometry once per resize and interpolates visual material,
 * camera choreography, lighting polarity, and typography accents continuously at 60fps.
 */
export class ScrollNarrative {
  private sections: HTMLElement[] = [];
  private anchorsY: number[] = [0, 900, 1800, 2700, 3600];
  private maxScrollY = 3600;

  private targetT = 0;
  private smoothT = 0;
  private lastWrittenBg = '';
  private lastWrittenAccent = '';
  private lastPolarity: 'light' | 'dark' | '' = '';
  private lastActiveAct = -1;

  public readonly state: NarrativeFrame = {
    progress: 0,
    activeActIndex: 0,
    pageScrollNorm: 0,
    epochWeights: [1, 0, 0, 0],
    camera: { ...PRODUCT_STORY.acts[0].camera },
    contourDensity: PRODUCT_STORY.acts[0].theme.contourDensity,
    act5Dim: 0,
    accentRgb: [...PRODUCT_STORY.acts[0].theme.accentRgb],
    bgRgb: [...PRODUCT_STORY.acts[0].theme.bgRgb],
    navPolarity: 'light',
  };

  public attachSections(sections: HTMLElement[]): void {
    this.sections = sections;
    this.recomputeLayout();
    this.syncImmediate();
  }

  public recomputeLayout(): void {
    if (this.sections.length === 0) return;
    const vh = Math.max(1, window.innerHeight);
    const docHeight = document.documentElement.scrollHeight;
    this.maxScrollY = Math.max(1, docHeight - vh);

    this.anchorsY = this.sections.map((sec, idx) => {
      if (idx === 0) return 0;
      return clamp(sec.offsetTop, 0, this.maxScrollY);
    });

    // Enforce strictly monotonic anchor positions
    for (let i = 1; i < this.anchorsY.length; i++) {
      if (this.anchorsY[i] <= this.anchorsY[i - 1] + 24) {
        this.anchorsY[i] = this.anchorsY[i - 1] + 24;
      }
    }
  }

  private sampleTargetProgress(): number {
    const sy = clamp(window.scrollY || window.pageYOffset || 0, 0, this.maxScrollY);
    const anchors = this.anchorsY;
    if (sy <= anchors[0]) return 0;
    const lastIdx = anchors.length - 1;
    if (sy >= anchors[lastIdx]) return lastIdx;

    for (let i = 0; i < lastIdx; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (sy >= a && sy <= b) {
        const raw = (sy - a) / Math.max(1, b - a);
        // Subtle plateau hold near section centers, fluid ease between acts
        const eased = smoothstep(0.06, 0.94, raw);
        return i + eased;
      }
    }
    return 0;
  }

  public syncImmediate(): void {
    this.targetT = this.sampleTargetProgress();
    this.smoothT = this.targetT;
    this.evaluateAt(this.smoothT);
    this.applyDomTheme();
  }

  public scrollToAct(index: number): void {
    const clamped = clamp(index, 0, this.sections.length - 1);
    const targetY = this.anchorsY[clamped] ?? 0;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }

  public tick(dt: number): NarrativeFrame {
    this.targetT = this.sampleTargetProgress();
    // Exponential frame-rate-independent smoothing (~60fps silky glide)
    const alpha = 1.0 - Math.exp(-dt * 11.5);
    this.smoothT = lerp(this.smoothT, this.targetT, alpha);
    if (Math.abs(this.targetT - this.smoothT) < 0.0004) {
      this.smoothT = this.targetT;
    }

    this.evaluateAt(this.smoothT);
    this.applyDomTheme();
    return this.state;
  }

  private evaluateAt(t: number): void {
    const acts = PRODUCT_STORY.acts;
    const clampedT = clamp(t, 0, acts.length - 1);
    const idx0 = Math.min(acts.length - 2, Math.floor(clampedT));
    const idx1 = idx0 + 1;
    const frac = clampedT - idx0;

    const a0: ActDescriptor = acts[idx0];
    const a1: ActDescriptor = acts[idx1];

    this.state.progress = clampedT;
    this.state.activeActIndex = Math.round(clampedT);
    this.state.pageScrollNorm = clamp((window.scrollY || 0) / Math.max(1, this.maxScrollY), 0, 1);

    for (let i = 0; i < 4; i++) {
      this.state.epochWeights[i] = lerp(a0.theme.epochWeights[i], a1.theme.epochWeights[i], frac);
    }

    this.state.camera.yaw = lerp(a0.camera.yaw, a1.camera.yaw, frac);
    this.state.camera.pitch = lerp(a0.camera.pitch, a1.camera.pitch, frac);
    this.state.camera.dist = lerp(a0.camera.dist, a1.camera.dist, frac);
    this.state.camera.targetX = lerp(a0.camera.targetX, a1.camera.targetX, frac);
    this.state.camera.targetY = lerp(a0.camera.targetY, a1.camera.targetY, frac);
    this.state.camera.targetZ = lerp(a0.camera.targetZ, a1.camera.targetZ, frac);

    this.state.contourDensity = lerp(a0.theme.contourDensity, a1.theme.contourDensity, frac);
    this.state.act5Dim = lerp(a0.theme.act5Dim, a1.theme.act5Dim, frac);

    for (let c = 0; c < 3; c++) {
      this.state.accentRgb[c] = lerp(a0.theme.accentRgb[c], a1.theme.accentRgb[c], frac);
      this.state.bgRgb[c] = lerp(a0.theme.bgRgb[c], a1.theme.bgRgb[c], frac);
    }

    // Crisp polarity threshold between Act 02 (light silver) and Act 03 (dark charcoal)
    // Eliminates gray-on-gray contrast dips during cross-act transitions
    this.state.navPolarity = clampedT < 1.46 ? 'light' : 'dark';
  }

  private applyDomTheme(): void {
    const rootStyle = document.documentElement.style;
    const [ar, ag, ab] = this.state.accentRgb;
    const accentStr = `${Math.round(ar)}, ${Math.round(ag)}, ${Math.round(ab)}`;
    if (accentStr !== this.lastWrittenAccent) {
      this.lastWrittenAccent = accentStr;
      rootStyle.setProperty('--accent-rgb', accentStr);
      rootStyle.setProperty('--accent', `rgb(${accentStr})`);
    }

    const [br, bg, bb] = this.state.bgRgb;
    const bgStr = `rgb(${Math.round(br)}, ${Math.round(bg)}, ${Math.round(bb)})`;
    if (bgStr !== this.lastWrittenBg) {
      this.lastWrittenBg = bgStr;
      rootStyle.setProperty('--page-bg', bgStr);
    }

    if (this.state.navPolarity !== this.lastPolarity) {
      this.lastPolarity = this.state.navPolarity;
      document.body.setAttribute('data-nav-theme', this.state.navPolarity);
    }

    if (this.state.activeActIndex !== this.lastActiveAct) {
      this.lastActiveAct = this.state.activeActIndex;
      document.body.setAttribute('data-act', String(this.state.activeActIndex));
    }
  }
}
