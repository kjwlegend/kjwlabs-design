import { soundEngine } from '../audio/soundEngine';
import type { CaseStudy } from '../content/editorialData';
import {
  createCaseInteractiveStage,
  type CaseInteractiveStage,
  type VisualPlateMode,
} from './caseVisuals';

interface FoldState {
  progress: number;
  target: number;
  rafId: number;
  lastTime: number;
}

/**
 * Spread 02 Spatial Exhibition Controller:
 * Left rail: 3D Origami unfolding archival dossier plates (soft translucent cotton fold shadows).
 * Right desk: Full-height grand interactive engine showcase (1 active stage at a time -> <=1 WebGL2 ctx).
 */
export class ArchiveExhibitionController {
  private host: HTMLElement;
  private cases: CaseStudy[];
  private activeIdx = 0;
  private spreadActive = false;
  private mode: VisualPlateMode = 'final';

  private plateEls: HTMLElement[] = [];
  private foldStates: FoldState[] = [];
  private stageHost!: HTMLElement;
  private stageTitleEl!: HTMLElement;
  private stageCaptionEl!: HTMLElement;
  private stageTypeEl!: HTMLElement;
  private modeBtns!: NodeListOf<HTMLButtonElement>;
  private activeStage: CaseInteractiveStage | null = null;
  private mountedCaseIdx = -1;
  private reduceMotion: boolean;

  constructor(host: HTMLElement, cases: CaseStudy[]) {
    this.host = host;
    this.cases = cases;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderShell();
    this.selectCase(0, false);
  }

  public setSpreadActive(active: boolean): void {
    this.spreadActive = active;
    if (active) {
      this.ensureStageMounted(this.activeIdx);
      this.activeStage?.setActive(true);
      this.activeStage?.setVisible(true);
    } else {
      this.activeStage?.setVisible(false);
      this.activeStage?.setActive(false);
    }
  }

  private renderShell(): void {
    this.host.innerHTML = `
      <div class="archive-exhibition">
        <!-- Left 3D Origami Archival Index Rail -->
        <div class="archive-index-col">
          <div class="archive-col-head">
            <span class="folio-kicker-tag">FOLIO 02 · ARCHIVE</span>
            <h2 class="archive-heading">四件纸、书、笔、墨现场</h2>
            <p class="archive-lead">点选任意折叠印版，左栏纸页沿中缝 3D 展开档案，右侧展台即时载入实时引擎。</p>
          </div>
          <div class="archive-origami-list" id="archive-origami-list"></div>
        </div>

        <!-- Right Grand Interactive Exhibition Desk -->
        <div class="archive-desk-col">
          <div class="archive-desk-toolbar">
            <div class="archive-desk-meta">
              <span class="archive-live-dot" aria-hidden="true"></span>
              <span class="archive-desk-title" id="archive-desk-title">CASE 01 · MONOLITH</span>
            </div>
            <div class="visual-mode-group" role="tablist" aria-label="校样检视模式">
              <button type="button" class="mode-tab is-active" data-vmode="final">成稿预览</button>
              <button type="button" class="mode-tab" data-vmode="grid">网格结构线</button>
              <button type="button" class="mode-tab" data-vmode="riso">双色套印</button>
            </div>
          </div>

          <div class="archive-desk-stage case-visual-stage mode-final" id="archive-desk-stage"></div>

          <div class="archive-desk-footer">
            <p class="archive-desk-caption" id="archive-desk-caption"></p>
            <span class="archive-desk-type" id="archive-desk-type"></span>
          </div>
        </div>
      </div>
    `;

    const listHost = this.host.querySelector<HTMLElement>('#archive-origami-list')!;
    this.stageHost = this.host.querySelector<HTMLElement>('#archive-desk-stage')!;
    this.stageTitleEl = this.host.querySelector<HTMLElement>('#archive-desk-title')!;
    this.stageCaptionEl = this.host.querySelector<HTMLElement>('#archive-desk-caption')!;
    this.stageTypeEl = this.host.querySelector<HTMLElement>('#archive-desk-type')!;
    this.modeBtns = this.host.querySelectorAll<HTMLButtonElement>('.mode-tab');

    this.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = (btn.dataset.vmode as VisualPlateMode) || 'final';
        this.mode = nextMode;
        soundEngine.playPaperTap(false);
        this.modeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        this.stageHost.classList.remove('mode-final', 'mode-grid', 'mode-riso');
        this.stageHost.classList.add(`mode-${nextMode}`);
        this.activeStage?.setMode(nextMode);
      });
    });

    this.plateEls = [];
    this.foldStates = [];

    for (const item of this.cases) {
      const el = this.createOrigamiPlate(item);
      this.plateEls.push(el);
      const initP = item.index === 0 ? 1 : 0;
      this.foldStates.push({ progress: initP, target: initP, rafId: 0, lastTime: 0 });
      this.applyFoldCssVars(el, initP);
      listHost.appendChild(el);
    }
  }

  private createOrigamiPlate(item: CaseStudy): HTMLElement {
    const article = document.createElement('article');
    article.className = `origami-folio archive-plate accent-${item.accent}`;
    article.dataset.caseIndex = String(item.index);

    const coverBtn = document.createElement('button');
    coverBtn.type = 'button';
    coverBtn.className = 'archive-plate-cover';
    coverBtn.setAttribute('aria-expanded', String(item.index === 0));
    coverBtn.innerHTML = `
      <div class="plate-cover-left">
        <span class="plate-roman">${item.roman}</span>
        <div class="plate-titles">
          <span class="plate-code">${item.code}</span>
          <h3 class="plate-zh">${item.clientZh}</h3>
        </div>
      </div>
      <span class="plate-cue">
        <span class="cue-closed">展开 ↘</span>
        <span class="cue-open">正在检视</span>
      </span>
      <span class="corner-curl" aria-hidden="true"></span>
    `;

    coverBtn.addEventListener('click', () => {
      if (this.activeIdx !== item.index) {
        this.selectCase(item.index, true);
      }
    });

    const unfoldWrap = document.createElement('div');
    unfoldWrap.className = 'folio-unfold-wrap';

    const unfoldInner = document.createElement('div');
    unfoldInner.className = 'folio-unfold-inner';

    unfoldInner.innerHTML = `
      <div class="folio-reverse-flap archive-reverse-flap">
        <span class="reverse-stamp">${item.reverseStamp}</span>
        <span class="reverse-note">${item.reverseNote}</span>
      </div>
      <div class="folio-crease-seam"><span>✂ PAPER FOLD CREASE · 折纸中缝</span></div>
      <div class="archive-plate-body">
        <p class="archive-plate-summary">${item.summary}</p>
        <div class="archive-plate-kpis">
          ${item.metrics
            .map(
              (m) => `
            <span class="folio-kpi-pill">
              <strong>${m.value}</strong>
              <span>${m.label}</span>
            </span>`
            )
            .join('')}
        </div>
        <div class="archive-plate-story">
          <p><strong>策略 · </strong>${item.narrative.strategy}</p>
          <p class="archive-plate-outcome"><strong>成果 · </strong>${item.narrative.outcome}</p>
        </div>
        <div class="archive-plate-swatches">
          ${item.palette
            .map(
              (sw) => `
            <span class="token-swatch">
              <i style="background:${sw.hex}"></i>
              <em>${sw.name}</em>
            </span>`
            )
            .join('')}
        </div>
      </div>
    `;

    unfoldWrap.appendChild(unfoldInner);
    article.appendChild(coverBtn);
    article.appendChild(unfoldWrap);
    return article;
  }

  private selectCase(idx: number, playAudio: boolean): void {
    if (idx < 0 || idx >= this.cases.length) return;
    this.activeIdx = idx;
    const item = this.cases[idx];

    if (playAudio) {
      soundEngine.playPaperFold(true);
    }

    this.plateEls.forEach((el, i) => {
      const isOpen = i === idx;
      el.classList.toggle('is-open', isOpen);
      const btn = el.querySelector<HTMLButtonElement>('.archive-plate-cover');
      btn?.setAttribute('aria-expanded', String(isOpen));
      this.animateFold(i, isOpen ? 1 : 0);
    });

    this.stageTitleEl.textContent = `${item.code} — ${item.clientZh}`;
    this.stageCaptionEl.textContent = item.visualCaption;
    this.stageTypeEl.textContent = item.typePairing;

    if (this.spreadActive) {
      this.ensureStageMounted(idx);
      this.activeStage?.setActive(true);
      this.activeStage?.setVisible(true);
    }
  }

  private ensureStageMounted(idx: number): void {
    if (this.mountedCaseIdx === idx && this.activeStage) return;
    const item = this.cases[idx];
    if (!item) return;

    this.activeStage?.destroy();
    this.activeStage = null;
    this.stageHost.innerHTML = '';

    const stage = createCaseInteractiveStage(this.stageHost, item.visualKind);
    stage.setMode(this.mode);
    this.activeStage = stage;
    this.mountedCaseIdx = idx;
  }

  private animateFold(idx: number, target: number): void {
    const state = this.foldStates[idx];
    const el = this.plateEls[idx];
    if (!state || !el) return;

    state.target = target;
    if (this.reduceMotion) {
      state.progress = target;
      this.applyFoldCssVars(el, target);
      return;
    }

    if (state.rafId) return;
    state.lastTime = performance.now();

    const step = (now: number): void => {
      const dt = Math.min((now - state.lastTime) / 1000, 0.05);
      state.lastTime = now;

      const diff = state.target - state.progress;
      const speed = state.target > state.progress ? 6.5 : 8.0;
      state.progress += diff * (1 - Math.exp(-speed * dt));

      if (Math.abs(state.target - state.progress) < 0.004) {
        state.progress = state.target;
        this.applyFoldCssVars(el, state.progress);
        state.rafId = 0;
        return;
      }

      this.applyFoldCssVars(el, state.progress);
      state.rafId = requestAnimationFrame(step);
    };

    state.rafId = requestAnimationFrame(step);
  }

  private applyFoldCssVars(el: HTMLElement, p: number): void {
    const vPocket = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
    const ao = Math.min(0.20, (1 - p) * 0.09 + vPocket * 0.11 + 0.015);
    const upperAngle = (1 - p) * 64;
    const lowerAngle = -(1 - p) * 58;
    const planeLit = 0.95 + 0.05 * p;

    el.style.setProperty('--fold-p', p.toFixed(4));
    el.style.setProperty('--crease-ao', ao.toFixed(4));
    el.style.setProperty('--fold-upper-deg', `${upperAngle.toFixed(2)}deg`);
    el.style.setProperty('--fold-lower-deg', `${lowerAngle.toFixed(2)}deg`);
    el.style.setProperty('--fold-lit', planeLit.toFixed(4));
  }

  public destroy(): void {
    this.activeStage?.destroy();
    for (const st of this.foldStates) {
      if (st.rafId) cancelAnimationFrame(st.rafId);
    }
  }
}
