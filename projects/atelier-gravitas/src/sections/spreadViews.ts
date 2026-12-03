import { soundEngine } from '../audio/soundEngine';
import type { EditorialData } from '../content/editorialData';
import { stampArchivalSeal, type SealStyleId } from '../seal/archivalSeal';

/* ==========================================================================
   FOLIO 00 · COVER (GRAVITAS GRAVITY × WEIGHT + FIXED SIBLING MARGIN PEN)
   ========================================================================== */

export function renderCoverSpread(host: HTMLElement, data: EditorialData): void {
  host.innerHTML = `
    <div class="cover-sheet-content">
      <div class="cover-top-meta">
        <div class="hero-kicker-row">
          <span class="hero-kicker-dot" aria-hidden="true"></span>
          <span class="hero-kicker">${data.hero.kicker}</span>
        </div>
        <div class="weight-telemetry" aria-live="polite">
          <span class="wt-pill" id="gravitas-weight-readout">WEIGHT 540</span>
          <span class="wt-pill wt-pill-muted" id="gravitas-mass-readout">MASS 1.36g</span>
        </div>
      </div>

      <!-- Kinetic Optical Weight & Gravity Centerpiece -->
      <div class="gravitas-field-plaque" id="gravitas-weight-stage">
        <canvas id="gravitas-weight-canvas" aria-label="GRAVITAS 动态字重与重力交互主标"></canvas>
        <div class="gravitas-field-caption">
          <span>GRAVITAS = 重力 × 字重 · 移动指针汇聚视觉重量，按住可施加全字重压印</span>
          <span>OPTICAL WEIGHT AXIS · 100 — 900</span>
        </div>
      </div>

      <!-- Asymmetric Editorial Statement & Navigation Entry -->
      <div class="cover-lower-grid">
        <div class="cover-statement-col">
          <h1 class="hero-headline-zh" id="hero-headline-zh">${data.hero.headlineZh}</h1>
          <p class="hero-subline-en">${data.hero.sublineEn}</p>
        </div>

        <div class="cover-guide-col">
          <div class="cover-guide-list">
            ${data.hero.introColumns
              .map(
                (col) => `
              <div class="cover-guide-row">
                <span class="guide-num">${col.code}</span>
                <div>
                  <strong>${col.titleZh}</strong>
                  <span>${col.body}</span>
                </div>
              </div>`
              )
              .join('')}
          </div>
          <div class="cover-cta-row">
            <button type="button" class="swiss-btn" id="cover-open-btn">${data.hero.scrollCue}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Sibling Drawing Layer (z-index: 20) & Floating Dock (z-index: 30) -> Zero Stacking-Context Trap -->
    <canvas id="margin-pen-canvas" class="margin-pen-canvas" aria-hidden="true"></canvas>
    <div id="margin-nib-cursor" class="margin-nib-cursor" aria-hidden="true" data-tone="sumi">
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
        <g transform="translate(13,13) rotate(-30)">
          <line x1="-8" y1="0" x2="8" y2="0" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <line x1="0" y1="0" x2="0" y2="-11" stroke="currentColor" stroke-width="1" stroke-dasharray="2 1.5" opacity="0.55" />
        </g>
      </svg>
    </div>

    <div class="margin-pen-dock" aria-label="边栏蘸水笔试写工具">
      <div class="pen-tools-bar" id="margin-pen-tools">
        <span class="pen-tools-hint">30° 平头笔 · 在留白处书写</span>
        <div class="pen-tone-group">
          <button type="button" class="pen-tone-dot is-active" data-pen-tone="sumi" title="松烟炭墨"><i></i></button>
          <button type="button" class="pen-tone-dot" data-pen-tone="vermilion" title="朱砂批校"><i></i></button>
          <button type="button" class="pen-tone-dot" data-pen-tone="cobalt" title="靛蓝批注"><i></i></button>
        </div>
      </div>
      <button type="button" class="margin-clear-btn" id="margin-pen-clear">轻拭纸面</button>
      <button type="button" class="margin-pen-toggle" id="margin-pen-toggle" aria-pressed="false">
        ${data.hero.gravityFootnote}
      </button>
    </div>
  `;
}

/* ==========================================================================
   FOLIO 01 · THESIS ("现在，什么人还会读纸质书？" + LIVE READING GRAVITY DEMO)
   ========================================================================== */

export function renderThesisSpread(host: HTMLElement, data: EditorialData): void {
  const m = data.manifesto;
  host.innerHTML = `
    <div class="spread-scroll-surface thesis-surface">
      <div class="thesis-two-page">
        <!-- Left Open Page: Core Provocation & Interactive Reading Gravity Comparator -->
        <div class="thesis-page-left">
          <div class="thesis-kicker-row">
            <span class="folio-kicker-tag">FOLIO 01 · ${m.titleEn}</span>
            <span class="thesis-page-num">P. 02</span>
          </div>

          <h2 class="thesis-display-question">${m.titleZh}</h2>
          <blockquote class="thesis-pullquote">${m.pullQuote}</blockquote>

          <!-- Interactive Reading Gravity Specimen Comparator -->
          <div class="gravity-comparator" id="gravity-comparator">
            <div class="comparator-head">
              <span class="comp-tag">INTERACTIVE EXPERIMENT // 阅读重力对照</span>
              <span class="comp-metric" id="gravity-comp-metric">600 GSM · 4m 18s 深度驻留</span>
            </div>

            <div class="comparator-stage" id="gravity-comp-stage">
              <span class="comp-margin-rule" aria-hidden="true"></span>
              <p class="comp-sample-zh" id="gravity-comp-sample">
                纸张并不是怀旧，纸张是对抗遗忘的空间坐标。当文字拥有边界、折痕与字重，思考便不再随指尖无声滑走。
              </p>
              <span class="comp-folio-tag" id="gravity-comp-folio">FOL. 042 · UPPER LEFT MARGIN</span>
            </div>

            <label class="comparator-slider-row">
              <span>0.0g 无摩擦信息流</span>
              <input
                type="range"
                id="gravity-comp-slider"
                min="0"
                max="100"
                step="1"
                value="84"
                aria-label="调节阅读重力：从无摩擦信息流到 600gsm 纸墨驻留"
              />
              <span>600g 纸墨驻留</span>
            </label>
          </div>
        </div>

        <!-- Center Book Spine Hairline -->
        <div class="thesis-center-gutter" aria-hidden="true"></div>

        <!-- Right Open Page: Three Sharp Contemporary Theses & Marginalia -->
        <div class="thesis-page-right">
          <div class="thesis-kicker-row">
            <span class="folio-kicker-tag">EDITORIAL THESES</span>
            <span class="thesis-page-num">P. 03</span>
          </div>

          <div class="thesis-essays-list">
            ${m.essays
              .map(
                (essay) => `
              <article class="thesis-essay-item">
                <h3>${essay.heading}</h3>
                <p>${essay.body}</p>
              </article>`
              )
              .join('')}
          </div>

          <div class="thesis-metrics-strip">
            ${m.metrics
              .map(
                (metric) => `
              <div class="thesis-metric-cell">
                <strong>${metric.value}</strong>
                <span>${metric.label}</span>
              </div>`
              )
              .join('')}
          </div>

          <aside class="thesis-marginalia-row" aria-label="编辑部印刷边注">
            ${m.marginalia
              .map(
                (note) => `
              <div class="marginalia-card tone-${note.tone}">
                <span class="marginalia-code">${note.code}</span>
                <p>${note.text}</p>
              </div>`
              )
              .join('')}
          </aside>
        </div>
      </div>
    </div>
  `;

  initReadingGravityDemo(host);
}

function initReadingGravityDemo(host: HTMLElement): void {
  const slider = host.querySelector<HTMLInputElement>('#gravity-comp-slider');
  const stage = host.querySelector<HTMLElement>('#gravity-comp-stage');
  const sample = host.querySelector<HTMLElement>('#gravity-comp-sample');
  const metric = host.querySelector<HTMLElement>('#gravity-comp-metric');
  const folio = host.querySelector<HTMLElement>('#gravity-comp-folio');
  if (!slider || !stage || !sample || !metric || !folio) return;

  const apply = (): void => {
    const t = Number(slider.value) / 100; // 0 = weightless stream, 1 = archival 600gsm paper
    stage.style.setProperty('--g-t', t.toFixed(3));

    const leading = (1.32 + t * 0.62).toFixed(2);
    const tracking = (-0.01 + t * 0.065).toFixed(3);
    const padX = Math.round(10 + t * 24);
    const padY = Math.round(10 + t * 14);
    const fontSize = (13.5 + t * 4.5).toFixed(1);
    const inkOpacity = (0.48 + t * 0.5).toFixed(2);

    sample.style.lineHeight = leading;
    sample.style.letterSpacing = `${tracking}em`;
    sample.style.fontSize = `${fontSize}px`;
    sample.style.color = `rgba(20, 19, 17, ${inkOpacity})`;
    sample.style.fontFamily =
      t > 0.48
        ? 'var(--font-cjk)'
        : 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    sample.style.fontWeight = t > 0.62 ? '600' : '400';

    stage.style.padding = `${padY}px ${padX}px`;
    stage.style.backgroundColor = t > 0.3 ? '#FCF9F2' : '#F4F4F5';
    stage.style.borderRadius = `${Math.round((1 - t) * 12)}px`;
    folio.style.opacity = Math.max(0, (t - 0.35) / 0.65).toFixed(2);

    const gsm = Math.round(t * 600);
    const staySec = Math.round(18 + t * t * 240);
    const stayLabel =
      staySec >= 60
        ? `${Math.floor(staySec / 60)}m ${staySec % 60}s 深度驻留`
        : `${staySec}s 滑过即忘`;
    metric.textContent = `${gsm === 0 ? '0.0g 无摩擦信息流' : `${gsm} GSM 典藏纸重`} · ${stayLabel}`;
  };

  slider.addEventListener('input', apply);
  apply();
}

/* ==========================================================================
   FOLIO 04 · COLOPHON & INTERACTIVE EX LIBRIS COLLECTOR'S SEAL RITUAL
   ========================================================================== */

export class ColophonSealController {
  private host: HTMLElement;
  private data: EditorialData;
  private onReturnCover: () => void;

  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private sheetEl!: HTMLElement;
  private readCountEl!: HTMLElement;
  private sealStatusEl!: HTMLElement;
  private pressMeterFill!: HTMLElement;
  private sealClearBtn!: HTMLButtonElement;
  private styleBtns!: NodeListOf<HTMLButtonElement>;

  private selectedStyle: SealStyleId = 'zhuwen';
  private dpr = 1;
  private stampCount = 0;
  private pressStartT = 0;
  private pressing = false;
  private meterRaf = 0;
  private ro!: ResizeObserver;

  constructor(host: HTMLElement, data: EditorialData, onReturnCover: () => void) {
    this.host = host;
    this.data = data;
    this.onReturnCover = onReturnCover;
    this.render();
    this.cacheAndBind();
  }

  public updateVisitedCount(visited: number, total: number): void {
    if (this.readCountEl) {
      this.readCountEl.textContent = `${visited} / ${total} FOLIOS READ`;
    }
  }

  public setSpreadActive(active: boolean): void {
    if (active) {
      this.resizeCanvas();
    }
  }

  private render(): void {
    const p = this.data.practice;
    const col = this.data.colophon;

    this.host.innerHTML = `
      <div class="spread-scroll-surface colophon-surface">
        <div class="colophon-two-page">
          <!-- Left Page: Distilled Studio Practice & Commission Index -->
          <div class="colophon-left-page">
            <div class="thesis-kicker-row">
              <span class="folio-kicker-tag">FOLIO 04 · COLOPHON &amp; COMMISSION</span>
              <span class="thesis-page-num">ZÜRICH / SHANGHAI</span>
            </div>

            <h2 class="colophon-display-title">尾声、委约与藏书落款</h2>
            <p class="colophon-intro">
              ${p.subtitle}
            </p>

            <!-- Compact Sculptural Discipline Index (No Heavy Agency Cards) -->
            <div class="discipline-index">
              ${p.services
                .map(
                  (svc) => `
                <div class="discipline-row">
                  <span class="disc-code">${svc.code}</span>
                  <strong class="disc-zh">${svc.titleZh}</strong>
                  <span class="disc-en">${svc.titleEn}</span>
                </div>`
                )
                .join('')}
            </div>

            <!-- Selected Institutions Condensed Index -->
            <div class="colophon-clients-mini">
              <span class="colophon-label">SELECTED ARCHIVE · 2018–2026</span>
              <div class="colophon-client-tags">
                ${p.clients
                  .slice(0, 6)
                  .map((c) => `<span>${c.name} <em>${c.location}</em></span>`)
                  .join('')}
              </div>
            </div>

            <!-- Direct Commission Sign-Off -->
            <div class="colophon-contact-card">
              <div class="colophon-availability">
                <span class="avail-dot" aria-hidden="true"></span>
                <span>${col.availability}</span>
              </div>
              <div class="colophon-contact-row">
                <a href="mailto:${col.email}" class="colophon-email-link">${col.email}</a>
                <button type="button" class="swiss-btn swiss-btn-sm swiss-btn-ghost" id="copy-email-btn">复制联系邮箱</button>
              </div>
              <div class="colophon-addr-inline">
                ${col.addresses.map((a) => `<span><strong>${a.city}</strong> · ${a.line}</span>`).join('')}
              </div>
              <footer class="colophon-credit-footer">
                <span>${col.copyright}</span>
                <a href="https://kjwlabs.com" target="_blank" rel="noopener" class="colophon-credit-link">designed by KJWLabs</a>
              </footer>
            </div>
          </div>

          <!-- Right Page: Collector's Archival Certificate & Physical Carved Stone Seal -->
          <div class="colophon-right-page">
            <div class="exlibris-certificate" id="exlibris-sheet">
              <span class="proof-reg tl" aria-hidden="true">+</span>
              <span class="proof-reg tr" aria-hidden="true">+</span>
              <span class="proof-reg bl" aria-hidden="true">+</span>
              <span class="proof-reg br" aria-hidden="true">+</span>

              <div class="exlibris-print-layer">
                <div class="exlibris-header">
                  <span>ATELIER GRAVITAS · ARCHIVAL COLOPHON</span>
                  <span id="colophon-read-count">1 / 5 FOLIOS READ</span>
                </div>

                <div class="exlibris-body">
                  <p class="exlibris-verse">
                    凡经亲手翻阅者，<br />
                    皆可于此棉纸亲钤一印，为本次阅读落款。
                  </p>
                  <ul class="exlibris-spec-lines">
                    ${col.specs.map((s) => `<li>${s}</li>`).join('')}
                  </ul>
                </div>

                <div class="exlibris-seal-target-box" aria-hidden="true">
                  <span>钤印落款处 · PRESS &amp; HOLD ANYWHERE ON PAPER</span>
                </div>

                <div class="exlibris-footer">
                  <span id="exlibris-seal-status">未钤印 · AWAITING COLLECTOR'S CHOP</span>
                  <span>EDITION 2026 · N° 009</span>
                </div>
              </div>

              <!-- Interactive Carved Stone Seal Canvas -->
              <canvas id="exlibris-seal-canvas" class="exlibris-seal-canvas" aria-label="亲钤藏书印棉纸画布"></canvas>
            </div>

            <!-- Carved Seal Controls & Hold Pressure Gauge -->
            <div class="exlibris-controls">
              <div class="seal-style-group" role="tablist" aria-label="选择印章印文">
                <button type="button" class="seal-style-btn is-active" data-seal-style="zhuwen">朱文 · 重力造物</button>
                <button type="button" class="seal-style-btn" data-seal-style="baiwen">白文 · 落墨成章</button>
                <button type="button" class="seal-style-btn" data-seal-style="exlibris">藏书 · ISSUE 09</button>
              </div>

              <div class="seal-pressure-bar" aria-hidden="true">
                <span>轻按飞白</span>
                <div class="seal-meter-track"><i id="seal-meter-fill"></i></div>
                <span>重按饱墨</span>
              </div>

              <div class="exlibris-action-row">
                <button type="button" class="swiss-btn" id="exlibris-quick-stamp">按住钤印 · STAMP SEAL</button>
                <button type="button" class="swiss-btn swiss-btn-ghost swiss-btn-sm" id="exlibris-clear-btn">轻拭印记</button>
                <button type="button" class="swiss-btn swiss-btn-ghost swiss-btn-sm" id="btn-return-cover">合上专刊 ↺</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private cacheAndBind(): void {
    this.sheetEl = this.host.querySelector<HTMLElement>('#exlibris-sheet')!;
    this.canvas = this.host.querySelector<HTMLCanvasElement>('#exlibris-seal-canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.readCountEl = this.host.querySelector<HTMLElement>('#colophon-read-count')!;
    this.sealStatusEl = this.host.querySelector<HTMLElement>('#exlibris-seal-status')!;
    this.pressMeterFill = this.host.querySelector<HTMLElement>('#seal-meter-fill')!;
    this.sealClearBtn = this.host.querySelector<HTMLButtonElement>('#exlibris-clear-btn')!;
    this.styleBtns = this.host.querySelectorAll<HTMLButtonElement>('.seal-style-btn');

    this.styleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.playPaperTap(false);
        this.selectedStyle = (btn.dataset.sealStyle as SealStyleId) || 'zhuwen';
        this.styleBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });

    const startHold = (): void => {
      this.pressing = true;
      this.pressStartT = performance.now();
      this.animatePressMeter();
    };

    const finishStampAt = (x: number, y: number): void => {
      if (!this.pressing) return;
      this.pressing = false;
      cancelAnimationFrame(this.meterRaf);

      const holdMs = Math.max(70, performance.now() - this.pressStartT);
      const strength = Math.min(1.0, 0.34 + (holdMs / 620) * 0.66);
      this.pressMeterFill.style.transform = `scaleX(${strength.toFixed(3)})`;

      this.stampCount++;
      const sizePx = this.selectedStyle === 'exlibris' ? 112 : 90;
      stampArchivalSeal(this.ctx, this.dpr, x, y, {
        style: this.selectedStyle,
        strength,
        sizePx,
        serial: `2026 · N° ${String(9 + this.stampCount).padStart(3, '0')}`,
      });
      soundEngine.playSealPress(strength);

      const pressDesc = strength > 0.78 ? '饱墨沉实' : strength > 0.55 ? '润泽端正' : '微带飞白';
      this.sealStatusEl.textContent = `已亲钤第 ${this.stampCount} 印（${pressDesc}）· COLLECTOR VERIFIED`;
      this.sealClearBtn.style.opacity = '1';

      window.setTimeout(() => {
        if (!this.pressing) {
          this.pressMeterFill.style.transform = 'scaleX(0)';
        }
      }, 450);
    };

    // Direct press-and-hold anywhere on the cotton certificate sheet
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      startHold();
    });
    this.canvas.addEventListener('pointerup', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      finishStampAt(e.clientX - rect.left, e.clientY - rect.top);
    });
    this.canvas.addEventListener('pointerleave', () => {
      if (this.pressing) {
        this.pressing = false;
        cancelAnimationFrame(this.meterRaf);
        this.pressMeterFill.style.transform = 'scaleX(0)';
      }
    });

    // Dedicated Press-and-Hold button stamps inside the designated colophon target square
    const quickBtn = this.host.querySelector<HTMLButtonElement>('#exlibris-quick-stamp');
    quickBtn?.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      quickBtn.setPointerCapture(e.pointerId);
      startHold();
    });
    quickBtn?.addEventListener('pointerup', () => {
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      if (w <= 0 || h <= 0) return;
      const jitterX = (Math.random() - 0.5) * 34;
      const jitterY = (Math.random() - 0.5) * 20;
      finishStampAt(w * 0.72 + jitterX, h * 0.68 + jitterY);
    });

    this.sealClearBtn.addEventListener('click', () => {
      soundEngine.playPaperFold(false);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.stampCount = 0;
      this.sealStatusEl.textContent = "未钤印 · AWAITING COLLECTOR'S CHOP";
    });

    const copyBtn = this.host.querySelector<HTMLButtonElement>('#copy-email-btn');
    copyBtn?.addEventListener('click', () => {
      soundEngine.playPaperTap(false);
      const email = this.data.colophon.email;
      const done = (): void => {
        copyBtn.textContent = '已复制邮箱 ✓';
        window.setTimeout(() => {
          copyBtn.textContent = '复制联系邮箱';
        }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done).catch(done);
      } else {
        done();
      }
    });

    this.host.querySelector('#btn-return-cover')?.addEventListener('click', () => {
      this.onReturnCover();
    });

    this.ro = new ResizeObserver(() => this.resizeCanvas());
    this.ro.observe(this.sheetEl);
    this.resizeCanvas();
  }

  private animatePressMeter(): void {
    if (!this.pressing) return;
    const elapsed = performance.now() - this.pressStartT;
    const ratio = Math.min(1, 0.25 + (elapsed / 620) * 0.75);
    this.pressMeterFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
    this.meterRaf = requestAnimationFrame(() => this.animatePressMeter());
  }

  private resizeCanvas(): void {
    const cssW = this.sheetEl.clientWidth;
    const cssH = this.sheetEl.clientHeight;
    if (cssW < 20 || cssH < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(cssW * dpr);
    const h = Math.floor(cssH * dpr);
    if (this.canvas.width === w && this.canvas.height === h) return;

    let snap: HTMLCanvasElement | null = null;
    if (this.stampCount > 0 && this.canvas.width > 0 && this.canvas.height > 0) {
      snap = document.createElement('canvas');
      snap.width = this.canvas.width;
      snap.height = this.canvas.height;
      snap.getContext('2d')?.drawImage(this.canvas, 0, 0);
    }

    this.dpr = dpr;
    this.canvas.width = w;
    this.canvas.height = h;
    if (snap) {
      this.ctx.drawImage(snap, 0, 0, w, h);
    }
  }
}
