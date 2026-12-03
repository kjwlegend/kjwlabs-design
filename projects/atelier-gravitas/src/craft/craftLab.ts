import { soundEngine } from '../audio/soundEngine';
import type { CraftPreset, CraftSubstrate } from '../content/editorialData';
import { stampArchivalSeal, type SealStyleId } from '../seal/archivalSeal';
import {
  CraftLabGLRenderer,
  type CraftTypeVoice,
  type PrintMode,
} from './craftLabGL';

export interface CraftLabConfig {
  presets: CraftPreset[];
  substrates: CraftSubstrate[];
}

export class CraftLaboratoryController {
  private host: HTMLElement;
  private config: CraftLabConfig;

  private text: string;
  private mode: PrintMode = 'letterpress';
  private voice: CraftTypeVoice;
  private substrateId: CraftSubstrate['id'] = 'cotton';
  private fontSize: number;
  private tracking: number;
  private leading: number;

  // Paper & Ink GPU Shader Parameters
  private impressionDepth = 1.05;
  private inkSaturation = 0.96;
  private risoDrift = 3.2;
  private risoLpi = 56;
  private paperAbsorbency = 0.65;
  private inkTone = 0.92;
  private showGrid = false;

  private glRenderer: CraftLabGLRenderer | null = null;
  private pendingRenderRaf = 0;

  // Interactive Proof Approval Seal ("校样钤印")
  private sealMode = false;
  private sealCount = 0;
  private sealPressStart = 0;
  private sealCanvas!: HTMLCanvasElement;
  private sealCtx!: CanvasRenderingContext2D;
  private sealToggleBtn!: HTMLButtonElement;
  private sealClearBtn!: HTMLButtonElement;
  private sealDpr = 1;

  private proofBed!: HTMLElement;
  private glCanvas!: HTMLCanvasElement;
  private specimenBox!: HTMLElement;
  private textMain!: HTMLElement;
  private textCobalt!: HTMLElement;
  private textVermilion!: HTMLElement;
  private caliperOverlay!: HTMLElement;
  private caliperDims!: HTMLElement;
  private metaReadout!: HTMLElement;
  private substrateStamp!: HTMLElement;
  private gridToggleBtn!: HTMLButtonElement;

  private depthGroup!: HTMLElement;
  private satGroup!: HTMLElement;
  private driftGroup!: HTMLElement;
  private lpiGroup!: HTMLElement;
  private absorbGroup!: HTMLElement;
  private toneGroup!: HTMLElement;

  constructor(host: HTMLElement, config: CraftLabConfig) {
    this.host = host;
    this.config = config;

    const first = config.presets[0] ?? {
      label: '专刊主标',
      text: '信息的重量\nGRAVITAS',
      size: 68,
      tracking: 0.04,
      leading: 1.15,
      voice: 'serif' as CraftTypeVoice,
    };

    this.text = first.text;
    this.fontSize = first.size;
    this.tracking = first.tracking;
    this.leading = first.leading;
    this.voice = first.voice;

    this.render();
    this.cacheRefs();
    this.initGL();
    this.bindEvents();
    this.applyState();

    const ro = new ResizeObserver(() => {
      const rect = this.proofBed.getBoundingClientRect();
      this.glRenderer?.resize(rect.width, rect.height);
      this.resizeSealCanvas(rect.width, rect.height);
      this.updateCaliperBox();
    });
    ro.observe(this.proofBed);
  }

  public setSpreadActive(active: boolean): void {
    if (active) {
      const w = this.proofBed.clientWidth;
      const h = this.proofBed.clientHeight;
      this.glRenderer?.resize(w, h);
      this.resizeSealCanvas(w, h);
      this.renderGL();
      this.updateCaliperBox();
    } else if (this.sealMode) {
      this.sealMode = false;
      this.syncSealUI();
    }
  }

  private render(): void {
    this.host.innerHTML = `
      <div class="craft-workbench">
        <!-- Left Instrument Panel -->
        <aside class="craft-controls-panel" aria-label="Paper &amp; Ink Proofing Controls">
          <div class="craft-control-block">
            <div class="craft-block-head">
              <span class="craft-step">01</span>
              <span class="craft-label">SPECIMEN COPY / 试印文本</span>
            </div>
            <textarea id="craft-text-input" class="craft-textarea" rows="2" maxlength="48" aria-label="试印文本输入">${this.escapeHtml(this.text)}</textarea>
            <div class="craft-presets-row">
              ${this.config.presets
                .map(
                  (p, idx) =>
                    `<button type="button" class="craft-chip ${idx === 0 ? 'is-active' : ''}" data-preset-idx="${idx}">${p.label}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="craft-control-block">
            <div class="craft-block-head">
              <span class="craft-step">02</span>
              <span class="craft-label">PRINTING CRAFT / 纸与墨工艺</span>
            </div>
            <div class="craft-segmented" role="tablist" aria-label="出版印刷工艺模式">
              <button type="button" class="craft-seg-btn is-active" data-craft-mode="letterpress">
                <strong>棉纸压印</strong>
                <span>Letterpress</span>
              </button>
              <button type="button" class="craft-seg-btn" data-craft-mode="risograph">
                <strong>孔版套印</strong>
                <span>Risograph</span>
              </button>
              <button type="button" class="craft-seg-btn" data-craft-mode="inknib">
                <strong>毛细墨韵</strong>
                <span>Ink &amp; Nib</span>
              </button>
            </div>
          </div>

          <div class="craft-control-block">
            <div class="craft-block-head">
              <span class="craft-step">03</span>
              <span class="craft-label">TYPOGRAPHY &amp; INK / 版式与受墨参数</span>
            </div>

            <div class="craft-voice-row">
              <button type="button" class="craft-pill" data-voice="serif">衬线 Serif</button>
              <button type="button" class="craft-pill" data-voice="grotesk">无衬线 Grotesk</button>
              <button type="button" class="craft-pill" data-voice="mono">等宽 Mono</button>
            </div>

            <div class="craft-sliders-grid">
              <label class="craft-slider-row">
                <span>字号 SIZE</span>
                <input type="range" id="craft-size" min="28" max="104" step="1" value="${this.fontSize}" />
                <em id="craft-size-val">${this.fontSize}px</em>
              </label>
              <label class="craft-slider-row">
                <span>字距 TRACKING</span>
                <input type="range" id="craft-tracking" min="-0.04" max="0.28" step="0.01" value="${this.tracking}" />
                <em id="craft-tracking-val">${this.tracking.toFixed(2)}em</em>
              </label>
              <label class="craft-slider-row">
                <span>行高 LEADING</span>
                <input type="range" id="craft-leading" min="0.95" max="1.75" step="0.02" value="${this.leading}" />
                <em id="craft-leading-val">${this.leading.toFixed(2)}</em>
              </label>

              <!-- Letterpress controls -->
              <label class="craft-slider-row" id="craft-depth-group">
                <span>压印深度</span>
                <input type="range" id="craft-depth" min="0.3" max="1.5" step="0.05" value="${this.impressionDepth}" />
                <em id="craft-depth-val">${Math.round(this.impressionDepth * 100)}%</em>
              </label>
              <label class="craft-slider-row" id="craft-sat-group">
                <span>着墨浓度</span>
                <input type="range" id="craft-sat" min="0.25" max="1.15" step="0.05" value="${this.inkSaturation}" />
                <em id="craft-sat-val">${Math.round(this.inkSaturation * 100)}%</em>
              </label>

              <!-- Risograph controls -->
              <label class="craft-slider-row is-hidden" id="craft-drift-group">
                <span>套印错位</span>
                <input type="range" id="craft-drift" min="0" max="10" step="0.2" value="${this.risoDrift}" />
                <em id="craft-drift-val">${this.risoDrift.toFixed(1)}px</em>
              </label>
              <label class="craft-slider-row is-hidden" id="craft-lpi-group">
                <span>网目细腻度</span>
                <input type="range" id="craft-lpi" min="28" max="82" step="2" value="${this.risoLpi}" />
                <em id="craft-lpi-val">${this.risoLpi} LPI</em>
              </label>

              <!-- Ink & Nib Capillary controls -->
              <label class="craft-slider-row is-hidden" id="craft-absorb-group">
                <span>纸面吸墨度</span>
                <input type="range" id="craft-absorb" min="0.1" max="1.2" step="0.05" value="${this.paperAbsorbency}" />
                <em id="craft-absorb-val">${Math.round(this.paperAbsorbency * 100)}%</em>
              </label>
              <label class="craft-slider-row is-hidden" id="craft-tone-group">
                <span>墨色浓淡</span>
                <input type="range" id="craft-tone" min="0.35" max="1.15" step="0.05" value="${this.inkTone}" />
                <em id="craft-tone-val">${Math.round(this.inkTone * 100)}%</em>
              </label>
            </div>
          </div>

          <div class="craft-control-block">
            <div class="craft-block-head">
              <span class="craft-step">04</span>
              <span class="craft-label">ARCHIVAL PAPER / 典藏出版用纸</span>
            </div>
            <div class="craft-substrate-grid">
              ${this.config.substrates
                .map(
                  (sub) => `
                <button type="button" class="substrate-btn ${sub.id === this.substrateId ? 'is-active' : ''}" data-substrate="${sub.id}">
                  <span class="sub-swatch" style="background:${sub.bgHex}; color:${sub.inkHex};">Aa</span>
                  <span class="sub-meta">
                    <strong>${sub.nameZh}</strong>
                    <small>${sub.nameEn}</small>
                  </span>
                </button>`
                )
                .join('')}
            </div>
          </div>
        </aside>

        <!-- Right Live Paper & Ink Proofing Bed -->
        <div class="craft-proof-stage-wrap">
          <div class="craft-proof-bed substrate-cotton mode-letterpress" id="craft-proof-bed">
            <canvas class="craft-gl-canvas" id="craft-gl-canvas" aria-hidden="true"></canvas>
            <canvas class="proof-seal-canvas" id="craft-seal-canvas" aria-label="校样钤印图层"></canvas>

            <span class="proof-reg tl" aria-hidden="true">+</span>
            <span class="proof-reg tr" aria-hidden="true">+</span>
            <span class="proof-reg bl" aria-hidden="true">+</span>
            <span class="proof-reg br" aria-hidden="true">+</span>

            <div class="proof-grid-overlay" aria-hidden="true">
              <div class="proof-cols">
                ${Array.from({ length: 12 }).map(() => '<span></span>').join('')}
              </div>
            </div>

            <div class="proof-top-bar">
              <span class="proof-badge" id="craft-substrate-stamp">600 GSM COTTON WHITE · LETTERPRESS</span>
              <div class="proof-top-right">
                <span class="proof-readout" id="craft-meta-readout">68px · +0.04em · 1.15</span>
                <button type="button" class="proof-seal-btn" id="craft-seal-toggle" aria-pressed="false">印 · 校样钤印</button>
                <button type="button" class="proof-grid-btn proof-seal-clear" id="craft-seal-clear">拭印</button>
                <button type="button" class="proof-grid-btn" id="craft-grid-toggle" aria-pressed="false">网格</button>
              </div>
            </div>

            <div class="craft-specimen-viewport">
              <div class="craft-specimen-box" id="craft-specimen-box">
                <div class="specimen-caliper" id="craft-caliper" aria-hidden="true">
                  <span class="caliper-dims" id="craft-caliper-dims">0 × 0 px</span>
                </div>
                <div class="specimen-layer layer-cobalt" id="craft-layer-cobalt" aria-hidden="true"></div>
                <div class="specimen-layer layer-vermilion" id="craft-layer-vermilion" aria-hidden="true"></div>
                <div class="specimen-layer layer-main" id="craft-layer-main"></div>
              </div>
            </div>

            <div class="proof-bottom-bar">
              <span id="craft-substrate-desc">100% 长绒无酸纯白棉纸 · 高明度清透受墨</span>
              <span id="craft-engine-hint">WEBGL2 SDF PAPER RELIEF · 600 GSM 棉纸压印实测</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private cacheRefs(): void {
    this.proofBed = this.host.querySelector<HTMLElement>('#craft-proof-bed')!;
    this.glCanvas = this.host.querySelector<HTMLCanvasElement>('#craft-gl-canvas')!;
    this.sealCanvas = this.host.querySelector<HTMLCanvasElement>('#craft-seal-canvas')!;
    this.sealCtx = this.sealCanvas.getContext('2d')!;
    this.sealToggleBtn = this.host.querySelector<HTMLButtonElement>('#craft-seal-toggle')!;
    this.sealClearBtn = this.host.querySelector<HTMLButtonElement>('#craft-seal-clear')!;
    this.specimenBox = this.host.querySelector<HTMLElement>('#craft-specimen-box')!;
    this.textMain = this.host.querySelector<HTMLElement>('#craft-layer-main')!;
    this.textCobalt = this.host.querySelector<HTMLElement>('#craft-layer-cobalt')!;
    this.textVermilion = this.host.querySelector<HTMLElement>('#craft-layer-vermilion')!;
    this.caliperOverlay = this.host.querySelector<HTMLElement>('#craft-caliper')!;
    this.caliperDims = this.host.querySelector<HTMLElement>('#craft-caliper-dims')!;
    this.metaReadout = this.host.querySelector<HTMLElement>('#craft-meta-readout')!;
    this.substrateStamp = this.host.querySelector<HTMLElement>('#craft-substrate-stamp')!;
    this.gridToggleBtn = this.host.querySelector<HTMLButtonElement>('#craft-grid-toggle')!;

    this.depthGroup = this.host.querySelector<HTMLElement>('#craft-depth-group')!;
    this.satGroup = this.host.querySelector<HTMLElement>('#craft-sat-group')!;
    this.driftGroup = this.host.querySelector<HTMLElement>('#craft-drift-group')!;
    this.lpiGroup = this.host.querySelector<HTMLElement>('#craft-lpi-group')!;
    this.absorbGroup = this.host.querySelector<HTMLElement>('#craft-absorb-group')!;
    this.toneGroup = this.host.querySelector<HTMLElement>('#craft-tone-group')!;
  }

  private initGL(): void {
    try {
      const renderer = new CraftLabGLRenderer(this.glCanvas);
      if (renderer.supported()) {
        this.glRenderer = renderer;
        this.proofBed.classList.add('has-webgl');
        const rect = this.proofBed.getBoundingClientRect();
        renderer.resize(rect.width || 720, rect.height || 440);
      } else {
        renderer.destroy();
        this.glCanvas.style.display = 'none';
      }
    } catch {
      this.glCanvas.style.display = 'none';
    }
  }

  private bindEvents(): void {
    const textInput = this.host.querySelector<HTMLTextAreaElement>('#craft-text-input')!;
    const sizeInput = this.host.querySelector<HTMLInputElement>('#craft-size')!;
    const trackInput = this.host.querySelector<HTMLInputElement>('#craft-tracking')!;
    const leadInput = this.host.querySelector<HTMLInputElement>('#craft-leading')!;
    const depthInput = this.host.querySelector<HTMLInputElement>('#craft-depth')!;
    const satInput = this.host.querySelector<HTMLInputElement>('#craft-sat')!;
    const driftInput = this.host.querySelector<HTMLInputElement>('#craft-drift')!;
    const lpiInput = this.host.querySelector<HTMLInputElement>('#craft-lpi')!;
    const absorbInput = this.host.querySelector<HTMLInputElement>('#craft-absorb')!;
    const toneInput = this.host.querySelector<HTMLInputElement>('#craft-tone')!;

    textInput.addEventListener('input', () => {
      this.text = textInput.value || 'GRAVITAS';
      this.host.querySelectorAll('.craft-chip').forEach((c) => c.classList.remove('is-active'));
      this.scheduleApply();
    });

    this.host.querySelectorAll<HTMLButtonElement>('.craft-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.presetIdx);
        const preset = this.config.presets[idx];
        if (!preset) return;
        soundEngine.playPaperTap(false);
        this.text = preset.text;
        this.fontSize = preset.size;
        this.tracking = preset.tracking;
        this.leading = preset.leading;
        this.voice = preset.voice;

        textInput.value = this.text;
        sizeInput.value = String(this.fontSize);
        trackInput.value = String(this.tracking);
        leadInput.value = String(this.leading);

        this.host.querySelectorAll('.craft-chip').forEach((c) => c.classList.toggle('is-active', c === btn));
        this.applyState();
      });
    });

    this.host.querySelectorAll<HTMLButtonElement>('.craft-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = (btn.dataset.craftMode as PrintMode) || 'letterpress';
        soundEngine.playPaperTap(true);
        this.mode = nextMode;
        this.applyState();
      });
    });

    this.host.querySelectorAll<HTMLButtonElement>('[data-voice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playPaperTap(false);
        this.voice = (btn.dataset.voice as CraftTypeVoice) || 'serif';
        this.applyState();
      });
    });

    this.host.querySelectorAll<HTMLButtonElement>('[data-substrate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playPaperTap(false);
        this.substrateId = (btn.dataset.substrate as CraftSubstrate['id']) || 'cotton';
        this.applyState();
      });
    });

    this.gridToggleBtn.addEventListener('click', () => {
      soundEngine.playPaperTap(false);
      this.showGrid = !this.showGrid;
      this.applyState();
    });

    this.sealToggleBtn.addEventListener('click', () => {
      this.sealMode = !this.sealMode;
      soundEngine.playPaperTap(this.sealMode);
      this.syncSealUI();
    });

    this.sealClearBtn.addEventListener('click', () => {
      soundEngine.playPaperFold(false);
      this.sealCtx.clearRect(0, 0, this.sealCanvas.width, this.sealCanvas.height);
      this.sealCount = 0;
      this.syncSealUI();
    });

    this.sealCanvas.addEventListener('pointerdown', (e) => {
      if (!this.sealMode || e.button > 0) return;
      this.sealPressStart = performance.now();
    });

    this.sealCanvas.addEventListener('pointerup', (e) => {
      if (!this.sealMode || e.button > 0) return;
      const rect = this.sealCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const holdMs = Math.max(80, performance.now() - (this.sealPressStart || performance.now()));
      const strength = Math.min(1, 0.45 + (holdMs / 550) * 0.55);

      this.sealCount++;
      const styles: SealStyleId[] = ['proof', 'zhuwen', 'baiwen'];
      const chosen = styles[(this.sealCount - 1) % styles.length];
      stampArchivalSeal(this.sealCtx, this.sealDpr, x, y, {
        style: chosen,
        strength,
        sizePx: chosen === 'proof' ? 88 : 74,
        serial: `PROOF N° 0${this.sealCount}`,
      });
      soundEngine.playSealPress(strength);
      this.syncSealUI();
    });

    this.syncSealUI();

    sizeInput.addEventListener('input', () => {
      this.fontSize = Number(sizeInput.value);
      this.scheduleApply();
    });
    trackInput.addEventListener('input', () => {
      this.tracking = Number(trackInput.value);
      this.scheduleApply();
    });
    leadInput.addEventListener('input', () => {
      this.leading = Number(leadInput.value);
      this.scheduleApply();
    });
    depthInput.addEventListener('input', () => {
      this.impressionDepth = Number(depthInput.value);
      this.applyState();
    });
    satInput.addEventListener('input', () => {
      this.inkSaturation = Number(satInput.value);
      this.applyState();
    });
    driftInput.addEventListener('input', () => {
      this.risoDrift = Number(driftInput.value);
      this.applyState();
    });
    lpiInput.addEventListener('input', () => {
      this.risoLpi = Number(lpiInput.value);
      this.applyState();
    });
    absorbInput.addEventListener('input', () => {
      this.paperAbsorbency = Number(absorbInput.value);
      this.applyState();
    });
    toneInput.addEventListener('input', () => {
      this.inkTone = Number(toneInput.value);
      this.applyState();
    });
  }

  private scheduleApply(): void {
    if (this.pendingRenderRaf) return;
    this.pendingRenderRaf = requestAnimationFrame(() => {
      this.pendingRenderRaf = 0;
      this.applyState();
    });
  }

  private applyState(): void {
    const sub = this.config.substrates.find((s) => s.id === this.substrateId) ?? this.config.substrates[0];

    this.host.querySelectorAll<HTMLButtonElement>('.craft-seg-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.craftMode === this.mode);
    });
    this.host.querySelectorAll<HTMLButtonElement>('[data-voice]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.voice === this.voice);
    });
    this.host.querySelectorAll<HTMLButtonElement>('[data-substrate]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.substrate === this.substrateId);
    });

    this.host.querySelector('#craft-size-val')!.textContent = `${this.fontSize}px`;
    this.host.querySelector('#craft-tracking-val')!.textContent = `${this.tracking >= 0 ? '+' : ''}${this.tracking.toFixed(2)}em`;
    this.host.querySelector('#craft-leading-val')!.textContent = this.leading.toFixed(2);
    this.host.querySelector('#craft-depth-val')!.textContent = `${Math.round(this.impressionDepth * 100)}%`;
    this.host.querySelector('#craft-sat-val')!.textContent = `${Math.round(this.inkSaturation * 100)}%`;
    this.host.querySelector('#craft-drift-val')!.textContent = `${this.risoDrift.toFixed(1)}px`;
    this.host.querySelector('#craft-lpi-val')!.textContent = `${this.risoLpi} LPI`;
    this.host.querySelector('#craft-absorb-val')!.textContent = `${Math.round(this.paperAbsorbency * 100)}%`;
    this.host.querySelector('#craft-tone-val')!.textContent = `${Math.round(this.inkTone * 100)}%`;

    this.depthGroup.classList.toggle('is-hidden', this.mode !== 'letterpress');
    this.satGroup.classList.toggle('is-hidden', this.mode !== 'letterpress');
    this.driftGroup.classList.toggle('is-hidden', this.mode !== 'risograph');
    this.lpiGroup.classList.toggle('is-hidden', this.mode !== 'risograph');
    this.absorbGroup.classList.toggle('is-hidden', this.mode !== 'inknib');
    this.toneGroup.classList.toggle('is-hidden', this.mode !== 'inknib');

    this.proofBed.classList.remove('substrate-cotton', 'substrate-ivory', 'substrate-celadon');
    this.proofBed.classList.add(`substrate-${this.substrateId}`);

    this.proofBed.classList.remove('mode-letterpress', 'mode-risograph', 'mode-inknib');
    this.proofBed.classList.add(`mode-${this.mode}`);
    this.proofBed.classList.toggle('show-grid', this.showGrid);

    this.proofBed.classList.remove('voice-serif', 'voice-grotesk', 'voice-mono');
    this.proofBed.classList.add(`voice-${this.voice}`);

    this.gridToggleBtn.classList.toggle('is-active', this.showGrid);
    this.gridToggleBtn.setAttribute('aria-pressed', String(this.showGrid));

    this.proofBed.style.setProperty('--craft-size', `${this.fontSize}px`);
    this.proofBed.style.setProperty('--craft-tracking', `${this.tracking}em`);
    this.proofBed.style.setProperty('--craft-leading', String(this.leading));
    this.proofBed.style.setProperty('--craft-drift-x', `${this.risoDrift}px`);
    this.proofBed.style.setProperty('--craft-drift-y', `${(-this.risoDrift * 0.65).toFixed(2)}px`);

    const formatted = this.escapeHtml(this.text).replace(/\n/g, '<br/>');
    this.textMain.innerHTML = formatted;
    this.textCobalt.innerHTML = formatted;
    this.textVermilion.innerHTML = formatted;

    const modeName =
      this.mode === 'letterpress'
        ? 'LETTERPRESS SDF'
        : this.mode === 'risograph'
          ? '3-COLOR RISO HALFTONE'
          : 'CAPILLARY INK & NIB';

    this.substrateStamp.textContent = `${sub.nameEn} · ${modeName}`;
    this.metaReadout.textContent = `${this.fontSize}px · ${this.tracking >= 0 ? '+' : ''}${this.tracking.toFixed(2)}em · ${this.leading.toFixed(2)}`;
    this.host.querySelector('#craft-substrate-desc')!.textContent = sub.spec;

    const engineHint = this.host.querySelector('#craft-engine-hint');
    if (engineHint) {
      engineHint.textContent =
        this.mode === 'letterpress'
          ? 'WEBGL2 SDF PAPER RELIEF · 棉纸压印与自然天光边缘'
          : this.mode === 'risograph'
            ? 'WEBGL2 GPU HALFTONE · 15° / 75° / 45° 孔版分色套印'
            : 'WEBGL2 CAPILLARY INK · 纤维毛细羽化与笔画蓄墨浓淡';
    }

    this.renderGL();
    requestAnimationFrame(() => this.updateCaliperBox());
  }

  private renderGL(): void {
    if (!this.glRenderer) return;
    this.glRenderer.render({
      text: this.text,
      voice: this.voice,
      fontSize: this.fontSize,
      tracking: this.tracking,
      leading: this.leading,
      mode: this.mode,
      substrate: this.substrateId,
      impressionDepth: this.impressionDepth,
      inkSaturation: this.inkSaturation,
      risoDriftPx: this.risoDrift,
      risoLpi: this.risoLpi,
      paperAbsorbency: this.paperAbsorbency,
      inkTone: this.inkTone,
    });
  }

  private updateCaliperBox(): void {
    if (this.glRenderer) {
      const bedRect = this.proofBed.getBoundingClientRect();
      if (bedRect.width <= 0 || bedRect.height <= 0) return;
      const bounds = this.glRenderer.getCssBounds(bedRect.width, bedRect.height);
      this.specimenBox.style.width = `${Math.max(40, bounds.width)}px`;
      this.specimenBox.style.height = `${Math.max(24, bounds.height)}px`;
      this.caliperDims.textContent = `${bounds.width} × ${bounds.height} px · ${this.voice.toUpperCase()}`;
      this.caliperOverlay.style.opacity = this.showGrid ? '1' : '0';
      return;
    }

    const rect = this.textMain.getBoundingClientRect();
    const boxRect = this.specimenBox.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || boxRect.width <= 0) return;

    this.caliperDims.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)} px · ${this.voice.toUpperCase()}`;
    this.caliperOverlay.style.opacity = this.showGrid ? '1' : '0';
  }

  private resizeSealCanvas(cssW: number, cssH: number): void {
    if (cssW < 20 || cssH < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(cssW * dpr);
    const h = Math.floor(cssH * dpr);
    if (this.sealCanvas.width === w && this.sealCanvas.height === h) return;

    let snap: HTMLCanvasElement | null = null;
    if (this.sealCount > 0 && this.sealCanvas.width > 0 && this.sealCanvas.height > 0) {
      snap = document.createElement('canvas');
      snap.width = this.sealCanvas.width;
      snap.height = this.sealCanvas.height;
      snap.getContext('2d')?.drawImage(this.sealCanvas, 0, 0);
    }

    this.sealDpr = dpr;
    this.sealCanvas.width = w;
    this.sealCanvas.height = h;
    if (snap) {
      this.sealCtx.drawImage(snap, 0, 0, w, h);
    }
  }

  private syncSealUI(): void {
    this.sealCanvas.classList.toggle('is-seal-armed', this.sealMode);
    this.proofBed.classList.toggle('is-seal-armed', this.sealMode);
    this.sealToggleBtn.classList.toggle('is-active', this.sealMode);
    this.sealToggleBtn.setAttribute('aria-pressed', String(this.sealMode));
    this.sealToggleBtn.textContent = this.sealMode ? '✕ 退出钤印' : '印 · 校样钤印';
    this.sealClearBtn.classList.toggle('is-visible', this.sealCount > 0);
  }

  private escapeHtml(raw: string): string {
    return raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
