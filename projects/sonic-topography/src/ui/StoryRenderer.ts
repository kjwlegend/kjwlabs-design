import { PRODUCT_STORY } from '../content/productStory.ts';
import type { ChamberPresetId, RoomModeState, SilkBandId } from '../types.ts';

export interface StoryCallbacks {
  onNavigateAct: (actIndex: number) => void;
  onToggleSound: () => void;
  onSelectRoomMode: (mode: RoomModeState) => void;
  onSelectSilkBand: (band: SilkBandId) => void;
  onSelectChamberPreset: (preset: ChamberPresetId) => void;
}

/**
 * Builds and manages the 5-act Scrollytelling DOM purely from `PRODUCT_STORY`,
 * binding Act 02 room-mode comparison, Act 03 3-band frequency explorer,
 * Act 04 acoustic chamber presets, and Act 05 specs & reservation workflow.
 */
export class StoryRenderer {
  private callbacks: StoryCallbacks;

  private navButtons: HTMLButtonElement[] = [];
  private navProgressFill!: HTMLElement;
  private btnSound!: HTMLButtonElement;
  private soundLabelEl!: HTMLElement;

  private roomToggleBtns: Map<RoomModeState, HTMLButtonElement> = new Map();
  private roomStatusEl!: HTMLElement;
  private roomHeadlineEl!: HTMLElement;
  private roomSummaryEl!: HTMLElement;
  private roomMetricsGridEl!: HTMLElement;

  private silkBandBtns: Map<SilkBandId, HTMLButtonElement> = new Map();
  private silkRangeEl!: HTMLElement;
  private silkHeadlineEl!: HTMLElement;
  private silkDescEl!: HTMLElement;
  private silkMetricsEl!: HTMLElement;
  private silkHighlightBandEl!: SVGRectElement;
  private silkFocusDotEl!: SVGCircleElement;
  private silkFocusRingEl!: SVGCircleElement;
  private silkFocusLabelEl!: SVGTextElement;

  private chamberPresetBtns: Map<ChamberPresetId, HTMLButtonElement> = new Map();
  private chamberDescEl!: HTMLElement;
  private chamberNoteEl!: HTMLElement;
  private chamberAudioHintEl!: HTMLElement;
  public chamberArenaEl!: HTMLElement;
  public profileCanvasEl!: HTMLCanvasElement;

  public sectionEls: HTMLElement[] = [];

  constructor(
    navRoot: HTMLElement,
    storyRoot: HTMLElement,
    callbacks: StoryCallbacks
  ) {
    this.callbacks = callbacks;
    this.renderNavbar(navRoot);
    this.renderSections(storyRoot);
  }

  private renderNavbar(navRoot: HTMLElement): void {
    const { brand, acts } = PRODUCT_STORY;

    const inner = document.createElement('div');
    inner.className = 'nav-inner';

    // Left: Brand & Product emblem
    const brandBtn = document.createElement('button');
    brandBtn.type = 'button';
    brandBtn.className = 'nav-brand';
    brandBtn.addEventListener('click', () => this.callbacks.onNavigateAct(0));
    brandBtn.innerHTML = `
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="12" r="9.5"/>
          <circle cx="12" cy="12" r="5"/>
          <circle cx="12" cy="12" r="1.4" fill="currentColor"/>
        </svg>
      </span>
      <span class="brand-text-group">
        <span class="brand-name">${brand.name}</span>
        <span class="brand-divider">/</span>
        <span class="brand-model">${brand.productCode}</span>
      </span>
    `;

    // Center: 5-Act Reading Anchors
    const linksWrap = document.createElement('div');
    linksWrap.className = 'nav-links';
    linksWrap.setAttribute('role', 'navigation');
    linksWrap.setAttribute('aria-label', '章节导航');

    acts.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-link';
      btn.dataset.actIndex = String(act.index);
      btn.innerHTML = `<span class="nav-num">${act.numeral}</span><span class="nav-label">${act.navLabel}</span>`;
      btn.addEventListener('click', () => this.callbacks.onNavigateAct(act.index));
      linksWrap.appendChild(btn);
      this.navButtons.push(btn);
    });

    // Right: Minimal Sound Switch + CTA
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'nav-actions';

    this.btnSound = document.createElement('button');
    this.btnSound.type = 'button';
    this.btnSound.className = 'nav-sound-btn';
    this.btnSound.setAttribute('aria-pressed', 'false');
    this.btnSound.innerHTML = `
      <span class="sound-eq" aria-hidden="true">
        <i></i><i></i><i></i>
      </span>
      <span class="sound-label">${brand.soundOffLabel}</span>
    `;
    this.soundLabelEl = this.btnSound.querySelector('.sound-label')!;
    this.btnSound.addEventListener('click', () => this.callbacks.onToggleSound());

    const ctaBtn = document.createElement('button');
    ctaBtn.type = 'button';
    ctaBtn.className = 'nav-cta-btn';
    ctaBtn.textContent = brand.ctaLabel;
    ctaBtn.addEventListener('click', () => this.callbacks.onNavigateAct(4));

    actionsWrap.append(this.btnSound, ctaBtn);
    inner.append(brandBtn, linksWrap, actionsWrap);

    const progressTrack = document.createElement('div');
    progressTrack.className = 'nav-progress-track';
    this.navProgressFill = document.createElement('div');
    this.navProgressFill.className = 'nav-progress-fill';
    progressTrack.appendChild(this.navProgressFill);

    navRoot.append(inner, progressTrack);
  }

  private renderSections(storyRoot: HTMLElement): void {
    const act1 = this.buildAct1();
    const act2 = this.buildAct2();
    const act3 = this.buildAct3();
    const act4 = this.buildAct4();
    const act5 = this.buildAct5();

    this.sectionEls = [act1, act2, act3, act4, act5];
    storyRoot.append(...this.sectionEls);

    // Initialize default interactive states
    this.updateRoomMode('uncalibrated');
    this.updateSilkBand('mid');
    this.updateChamberPreset('studio');
  }

  private buildAct1(): HTMLElement {
    const act = PRODUCT_STORY.acts[0];
    const hero = PRODUCT_STORY.hero;

    const sec = document.createElement('section');
    sec.id = act.id;
    sec.className = 'act-section act-1';
    sec.setAttribute('data-surface', 'light');

    const container = document.createElement('div');
    container.className = 'act-container hero-container';

    const col = document.createElement('div');
    col.className = 'hero-column';

    const kicker = document.createElement('div');
    kicker.className = 'act-eyebrow';
    kicker.textContent = hero.kicker;

    const h1 = document.createElement('h1');
    h1.className = 'hero-headline';
    h1.textContent = hero.headline;

    const sub = document.createElement('p');
    sub.className = 'hero-subheadline';
    sub.textContent = hero.subheadline;

    const metricsGrid = document.createElement('div');
    metricsGrid.className = 'hero-metrics-grid';
    hero.metrics.forEach((m) => {
      const card = document.createElement('div');
      card.className = 'hero-metric-item';
      card.innerHTML = `
        <div class="metric-val">${m.value}</div>
        <div class="metric-label">${m.label}</div>
        <div class="metric-detail">${m.detail}</div>
      `;
      metricsGrid.appendChild(card);
    });

    const footerRow = document.createElement('div');
    footerRow.className = 'hero-actions';

    const exploreBtn = document.createElement('button');
    exploreBtn.type = 'button';
    exploreBtn.className = 'primary-ghost-btn';
    exploreBtn.innerHTML = `<span>${hero.scrollCue}</span><span class="arrow-down" aria-hidden="true">↓</span>`;
    exploreBtn.addEventListener('click', () => this.callbacks.onNavigateAct(1));

    const hint = document.createElement('span');
    hint.className = 'hero-hint';
    hint.textContent = hero.interactionHint;

    footerRow.append(exploreBtn, hint);
    col.append(kicker, h1, sub, metricsGrid, footerRow);
    container.appendChild(col);
    sec.appendChild(container);
    return sec;
  }

  private buildAct2(): HTMLElement {
    const act = PRODUCT_STORY.acts[1];
    const room = PRODUCT_STORY.roomTopography;

    const sec = document.createElement('section');
    sec.id = act.id;
    sec.className = 'act-section act-2';
    sec.setAttribute('data-surface', 'light');

    const container = document.createElement('div');
    container.className = 'act-container split-left';

    const panel = document.createElement('div');
    panel.className = 'editorial-panel panel-light';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'act-eyebrow';
    eyebrow.textContent = act.eyebrow;

    const title = document.createElement('h2');
    title.className = 'act-title';
    title.textContent = act.title;

    const lead = document.createElement('p');
    lead.className = 'act-lead';
    lead.textContent = room.lead;

    // 2-State Interactive Toggle
    const toggleWrap = document.createElement('div');
    toggleWrap.className = 'room-toggle-group';
    toggleWrap.setAttribute('role', 'tablist');
    toggleWrap.setAttribute('aria-label', '房间声场状态对比');

    (['uncalibrated', 'calibrated'] as const).forEach((modeKey) => {
      const cfg = room.states[modeKey];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'room-toggle-btn';
      btn.setAttribute('role', 'tab');
      btn.textContent = cfg.toggleLabel;
      btn.addEventListener('click', () => this.callbacks.onSelectRoomMode(modeKey));
      this.roomToggleBtns.set(modeKey, btn);
      toggleWrap.appendChild(btn);
    });

    const readoutCard = document.createElement('div');
    readoutCard.className = 'room-readout-card';

    this.roomStatusEl = document.createElement('div');
    this.roomStatusEl.className = 'room-status-tag';

    this.roomHeadlineEl = document.createElement('div');
    this.roomHeadlineEl.className = 'room-readout-headline';

    this.roomSummaryEl = document.createElement('p');
    this.roomSummaryEl.className = 'room-readout-summary';

    this.roomMetricsGridEl = document.createElement('div');
    this.roomMetricsGridEl.className = 'room-metrics-grid';

    readoutCard.append(
      this.roomStatusEl,
      this.roomHeadlineEl,
      this.roomSummaryEl,
      this.roomMetricsGridEl
    );

    // 3 Spatial Patents
    const patentsList = document.createElement('div');
    patentsList.className = 'patents-list';
    room.patents.forEach((p) => {
      const item = document.createElement('div');
      item.className = 'patent-item';
      item.innerHTML = `
        <span class="patent-code">${p.code}</span>
        <div class="patent-body">
          <div class="patent-title">${p.title}</div>
          <div class="patent-desc">${p.description}</div>
        </div>
      `;
      patentsList.appendChild(item);
    });

    panel.append(eyebrow, title, lead, toggleWrap, readoutCard, patentsList);
    container.appendChild(panel);
    sec.appendChild(container);
    return sec;
  }

  private buildAct3(): HTMLElement {
    const act = PRODUCT_STORY.acts[2];
    const silk = PRODUCT_STORY.silkMembrane;

    const sec = document.createElement('section');
    sec.id = act.id;
    sec.className = 'act-section act-3';
    sec.setAttribute('data-surface', 'dark');

    const container = document.createElement('div');
    container.className = 'act-container split-right';

    const panel = document.createElement('div');
    panel.className = 'editorial-panel panel-dark';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'act-eyebrow';
    eyebrow.textContent = act.eyebrow;

    const title = document.createElement('h2');
    title.className = 'act-title';
    title.textContent = act.title;

    const lead = document.createElement('p');
    lead.className = 'act-lead';
    lead.textContent = silk.lead;

    const craftNote = document.createElement('div');
    craftNote.className = 'craft-note';
    craftNote.textContent = silk.craftNote;

    // 3-Band Frequency Response Explorer
    const explorerWrap = document.createElement('div');
    explorerWrap.className = 'band-explorer';

    const explorerHeader = document.createElement('div');
    explorerHeader.className = 'explorer-header';
    explorerHeader.innerHTML = `<span>三频响应解析器 // FREQUENCY TOPOGRAPHY</span>`;

    this.silkRangeEl = document.createElement('span');
    this.silkRangeEl.className = 'explorer-range';
    explorerHeader.appendChild(this.silkRangeEl);

    const tabsRow = document.createElement('div');
    tabsRow.className = 'band-tabs-row';
    tabsRow.setAttribute('role', 'tablist');

    silk.bands.forEach((band) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'band-tab-btn';
      btn.setAttribute('role', 'tab');
      btn.innerHTML = `<span class="band-freq">${band.tabFreq}</span><span class="band-name">${band.tabName}</span>`;
      btn.addEventListener('click', () => this.callbacks.onSelectSilkBand(band.id));
      this.silkBandBtns.set(band.id, btn);
      tabsRow.appendChild(btn);
    });

    // Crisp Vector Frequency Response Curve (12 Hz - 48 kHz)
    const curveBox = document.createElement('div');
    curveBox.className = 'freq-curve-box';
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 420 96');
    svg.setAttribute('class', 'freq-curve-svg');

    // Subtle grid lines
    const gridGroup = document.createElementNS(svgNS, 'g');
    [24, 48, 72].forEach((y) => {
      const l = document.createElementNS(svgNS, 'line');
      l.setAttribute('x1', '0');
      l.setAttribute('y1', String(y));
      l.setAttribute('x2', '420');
      l.setAttribute('y2', String(y));
      l.setAttribute('class', 'curve-grid-line');
      gridGroup.appendChild(l);
    });
    [70, 218, 360].forEach((x) => {
      const l = document.createElementNS(svgNS, 'line');
      l.setAttribute('x1', String(x));
      l.setAttribute('y1', '8');
      l.setAttribute('x2', String(x));
      l.setAttribute('y2', '86');
      l.setAttribute('class', 'curve-grid-line');
      gridGroup.appendChild(l);
    });

    this.silkHighlightBandEl = document.createElementNS(svgNS, 'rect');
    this.silkHighlightBandEl.setAttribute('y', '6');
    this.silkHighlightBandEl.setAttribute('width', '96');
    this.silkHighlightBandEl.setAttribute('height', '78');
    this.silkHighlightBandEl.setAttribute('rx', '4');
    this.silkHighlightBandEl.setAttribute('class', 'curve-highlight-band');

    // Reference response path (flat 12 Hz - 48 kHz with gentle organic roll-off at extremes)
    const curvePath = document.createElementNS(svgNS, 'path');
    curvePath.setAttribute(
      'd',
      'M 10 68 C 30 42, 52 38, 86 38 L 330 38 C 365 38, 392 43, 412 58'
    );
    curvePath.setAttribute('class', 'curve-main-path');

    this.silkFocusRingEl = document.createElementNS(svgNS, 'circle');
    this.silkFocusRingEl.setAttribute('r', '10');
    this.silkFocusRingEl.setAttribute('class', 'curve-focus-ring');

    this.silkFocusDotEl = document.createElementNS(svgNS, 'circle');
    this.silkFocusDotEl.setAttribute('r', '4');
    this.silkFocusDotEl.setAttribute('class', 'curve-focus-dot');

    this.silkFocusLabelEl = document.createElementNS(svgNS, 'text');
    this.silkFocusLabelEl.setAttribute('class', 'curve-focus-label');

    // Axis ticks text
    const axisLabels = [
      { x: 12, text: '12 Hz' },
      { x: 130, text: '200 Hz' },
      { x: 218, text: '1.2 kHz' },
      { x: 356, text: '28 kHz' },
      { x: 408, text: '48 kHz' },
    ];
    const axisGroup = document.createElementNS(svgNS, 'g');
    axisLabels.forEach((lbl) => {
      const t = document.createElementNS(svgNS, 'text');
      t.setAttribute('x', String(lbl.x));
      t.setAttribute('y', '93');
      t.setAttribute('text-anchor', lbl.x > 390 ? 'end' : lbl.x < 30 ? 'start' : 'middle');
      t.setAttribute('class', 'curve-axis-text');
      t.textContent = lbl.text;
      axisGroup.appendChild(t);
    });

    svg.append(
      gridGroup,
      this.silkHighlightBandEl,
      curvePath,
      this.silkFocusRingEl,
      this.silkFocusDotEl,
      this.silkFocusLabelEl,
      axisGroup
    );
    curveBox.appendChild(svg);

    this.silkHeadlineEl = document.createElement('div');
    this.silkHeadlineEl.className = 'band-detail-headline';

    this.silkDescEl = document.createElement('p');
    this.silkDescEl.className = 'band-detail-desc';

    this.silkMetricsEl = document.createElement('div');
    this.silkMetricsEl.className = 'band-metrics-row';

    explorerWrap.append(
      explorerHeader,
      tabsRow,
      curveBox,
      this.silkHeadlineEl,
      this.silkDescEl,
      this.silkMetricsEl
    );

    panel.append(eyebrow, title, lead, craftNote, explorerWrap);
    container.appendChild(panel);
    sec.appendChild(container);
    return sec;
  }

  private buildAct4(): HTMLElement {
    const act = PRODUCT_STORY.acts[3];
    const chamber = PRODUCT_STORY.acousticChamber;

    const sec = document.createElement('section');
    sec.id = act.id;
    sec.className = 'act-section act-4';
    sec.setAttribute('data-surface', 'dark');

    const header = document.createElement('div');
    header.className = 'chamber-header';
    header.innerHTML = `
      <div class="act-eyebrow">${act.eyebrow}</div>
      <h2 class="chamber-title">${act.title}</h2>
      <p class="chamber-subtitle">${chamber.subtitle}</p>
    `;

    // Central open interactive WebGL2 chamber stage
    this.chamberArenaEl = document.createElement('div');
    this.chamberArenaEl.className = 'chamber-arena';

    const arenaHintBar = document.createElement('div');
    arenaHintBar.className = 'chamber-arena-hud';

    this.chamberAudioHintEl = document.createElement('span');
    this.chamberAudioHintEl.className = 'chamber-audio-hint';
    this.chamberAudioHintEl.textContent = chamber.idlePrompt;

    this.chamberNoteEl = document.createElement('span');
    this.chamberNoteEl.className = 'chamber-note-readout';
    this.chamberNoteEl.textContent = 'C4 · 261.6 Hz';

    arenaHintBar.append(this.chamberAudioHintEl, this.chamberNoteEl);
    this.chamberArenaEl.appendChild(arenaHintBar);

    // Bottom minimalist audition dock
    const dock = document.createElement('div');
    dock.className = 'chamber-dock';

    const presetsRow = document.createElement('div');
    presetsRow.className = 'chamber-presets-row';
    presetsRow.setAttribute('role', 'tablist');
    presetsRow.setAttribute('aria-label', '空间声学模拟环境');

    chamber.presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chamber-preset-btn';
      btn.setAttribute('role', 'tab');
      btn.innerHTML = `
        <span class="preset-top">
          <span class="preset-name">${p.name}</span>
          <span class="preset-rt">${p.rt60}</span>
        </span>
        <span class="preset-en">${p.enName}</span>
      `;
      btn.addEventListener('click', () => this.callbacks.onSelectChamberPreset(p.id));
      this.chamberPresetBtns.set(p.id, btn);
      presetsRow.appendChild(btn);
    });

    const dockBottom = document.createElement('div');
    dockBottom.className = 'chamber-dock-bottom';

    this.chamberDescEl = document.createElement('p');
    this.chamberDescEl.className = 'chamber-preset-desc';

    const spectrumWrap = document.createElement('div');
    spectrumWrap.className = 'chamber-spectrum-wrap';
    const specCaption = document.createElement('div');
    specCaption.className = 'spectrum-caption';
    specCaption.textContent = 'LIVE ACOUSTIC TOPOGRAPHY // 实时波面剖面与频谱响应';

    this.profileCanvasEl = document.createElement('canvas');
    this.profileCanvasEl.id = 'chamber-profile-canvas';
    this.profileCanvasEl.width = 460;
    this.profileCanvasEl.height = 56;
    spectrumWrap.append(specCaption, this.profileCanvasEl);

    dockBottom.append(this.chamberDescEl, spectrumWrap);
    dock.append(presetsRow, dockBottom);

    sec.append(header, this.chamberArenaEl, dock);
    return sec;
  }

  private buildAct5(): HTMLElement {
    const act = PRODUCT_STORY.acts[4];
    const specs = PRODUCT_STORY.specifications;
    const res = PRODUCT_STORY.reservation;
    const footer = PRODUCT_STORY.footer;

    const sec = document.createElement('section');
    sec.id = act.id;
    sec.className = 'act-section act-5';
    sec.setAttribute('data-surface', 'dark');

    const container = document.createElement('div');
    container.className = 'act-container specs-container';

    // 1) Technical Specifications Header & Matrix
    const specsHeader = document.createElement('div');
    specsHeader.className = 'specs-header';
    specsHeader.innerHTML = `
      <div class="act-eyebrow">${act.eyebrow}</div>
      <h2 class="act-title">${act.title}</h2>
      <p class="act-lead specs-lead">${specs.lead}</p>
    `;

    const specsGrid = document.createElement('div');
    specsGrid.className = 'specs-grid';
    specs.categories.forEach((cat) => {
      const card = document.createElement('div');
      card.className = 'spec-card';

      const rowsHtml = cat.rows
        .map(
          (r) => `
          <div class="spec-row">
            <dt class="spec-key">${r.label}</dt>
            <dd class="spec-val">${r.value}</dd>
          </div>
        `
        )
        .join('');

      card.innerHTML = `
        <div class="spec-card-head">
          <span class="spec-code">${cat.code}</span>
          <div>
            <h3 class="spec-title">${cat.title}</h3>
            <div class="spec-en">${cat.enTitle}</div>
          </div>
        </div>
        <dl class="spec-dl">${rowsHtml}</dl>
      `;
      specsGrid.appendChild(card);
    });

    // 2) Private Listening Session Reservation Card
    const resCard = document.createElement('div');
    resCard.className = 'reservation-card';

    const resInfo = document.createElement('div');
    resInfo.className = 'reservation-info';
    resInfo.innerHTML = `
      <div class="act-eyebrow">${res.eyebrow}</div>
      <h3 class="reservation-title">${res.title}</h3>
      <p class="reservation-desc">${res.description}</p>
      <div class="reservation-assurance">
        <span>72h 消声室基准老化校验</span>
        <span>·</span>
        <span>专属工程师全程陪同调校</span>
      </div>
    `;

    const resFormWrap = document.createElement('div');
    resFormWrap.className = 'reservation-form-wrap';

    const form = document.createElement('form');
    form.className = 'reservation-form';
    form.noValidate = true;

    const showroomOptions = res.showrooms
      .map((s) => `<option value="${s}">${s}</option>`)
      .join('');
    const envOptions = res.environments
      .map((e) => `<option value="${e}">${e}</option>`)
      .join('');
    const finishOptions = res.finishes
      .map((f) => `<option value="${f}">${f}</option>`)
      .join('');

    form.innerHTML = `
      <div class="form-row-2">
        <label class="form-field">
          <span class="field-label">您的称呼</span>
          <input type="text" name="guestName" required placeholder="例如：林先生 / Ms. Chen" autocomplete="name" />
        </label>
        <label class="form-field">
          <span class="field-label">手机或电子邮箱</span>
          <input type="text" name="contact" required placeholder="用于接收预约通行码" autocomplete="email" />
        </label>
      </div>
      <div class="form-row-2">
        <label class="form-field">
          <span class="field-label">试听声学实验室</span>
          <select name="showroom">${showroomOptions}</select>
        </label>
        <label class="form-field">
          <span class="field-label">声场模拟偏好</span>
          <select name="environment">${envOptions}</select>
        </label>
      </div>
      <label class="form-field">
        <span class="field-label">意向饰面工艺</span>
        <select name="finish">${finishOptions}</select>
      </label>
      <div class="form-error" role="alert" aria-live="polite"></div>
      <button type="submit" class="submit-reservation-btn">${res.submitLabel}</button>
    `;

    const confirmBox = document.createElement('div');
    confirmBox.className = 'reservation-confirmed';
    confirmBox.hidden = true;

    const errorBox = form.querySelector('.form-error') as HTMLElement;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const guestName = String(data.get('guestName') || '').trim();
      const contact = String(data.get('contact') || '').trim();
      const showroom = String(data.get('showroom') || '');
      const environment = String(data.get('environment') || '');
      const finish = String(data.get('finish') || '');

      if (!guestName || !contact) {
        errorBox.textContent = '请填写您的称呼与联系方式，以便生成私享试听席位码。';
        return;
      }
      errorBox.textContent = '';

      const passCode = `AURA-${Math.floor(1000 + Math.random() * 8999)}`;
      confirmBox.replaceChildren();

      const badge = document.createElement('div');
      badge.className = 'confirm-badge';
      badge.textContent = `RESERVATION CONFIRMED // ${passCode}`;

      const heading = document.createElement('h4');
      heading.className = 'confirm-heading';
      heading.textContent = `${guestName}，您的专属声学试听时段已登记`;

      const summary = document.createElement('p');
      summary.className = 'confirm-summary';
      summary.textContent = `实验室顾问将通过「${contact}」与您确认具体到访时间，并为您预先载入对应声场模型。`;

      const metaList = document.createElement('div');
      metaList.className = 'confirm-meta-list';
      [
        ['试听空间', showroom],
        ['预置声场', environment],
        ['品鉴饰面', finish],
      ].forEach(([k, v]) => {
        const row = document.createElement('div');
        row.className = 'confirm-meta-row';
        const kEl = document.createElement('span');
        kEl.textContent = k;
        const vEl = document.createElement('strong');
        vEl.textContent = v;
        row.append(kEl, vEl);
        metaList.appendChild(row);
      });

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'confirm-reset-btn';
      resetBtn.textContent = '修改或重新预约';
      resetBtn.addEventListener('click', () => {
        confirmBox.hidden = true;
        form.hidden = false;
      });

      confirmBox.append(badge, heading, summary, metaList, resetBtn);
      form.hidden = true;
      confirmBox.hidden = false;
    });

    resFormWrap.append(form, confirmBox);
    resCard.append(resInfo, resFormWrap);

    // 3) Architectural Brand Footer
    const footEl = document.createElement('footer');
    footEl.className = 'brand-footer';

    const footLeft = document.createElement('div');
    footLeft.className = 'footer-left';
    footLeft.innerHTML = `
      <div class="footer-brand">${PRODUCT_STORY.brand.name} · ${PRODUCT_STORY.brand.productCode}</div>
      <div class="footer-copy">${footer.copyright}</div>
      <div class="footer-note">${footer.note} · <a href="https://kjwlabs.com" target="_blank" rel="noopener" class="footer-credit-link">designed by KJWLabs</a></div>
    `;

    const backTopBtn = document.createElement('button');
    backTopBtn.type = 'button';
    backTopBtn.className = 'back-to-top-btn';
    backTopBtn.textContent = footer.backToTop;
    backTopBtn.addEventListener('click', () => this.callbacks.onNavigateAct(0));

    footEl.append(footLeft, backTopBtn);

    container.append(specsHeader, specsGrid, resCard, footEl);
    sec.appendChild(container);
    return sec;
  }

  public updateNavProgress(activeActIndex: number, pageScrollNorm: number): void {
    this.navButtons.forEach((btn, idx) => {
      const active = idx === activeActIndex;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'true' : 'false');
    });
    this.navProgressFill.style.transform = `scaleX(${Math.max(0.02, Math.min(1, pageScrollNorm)).toFixed(4)})`;
  }

  public updateSoundState(enabled: boolean, explicitlyMuted: boolean): void {
    this.btnSound.classList.toggle('is-on', enabled);
    this.btnSound.setAttribute('aria-pressed', String(enabled));
    this.soundLabelEl.textContent = enabled
      ? PRODUCT_STORY.brand.soundOnLabel
      : PRODUCT_STORY.brand.soundOffLabel;

    this.chamberAudioHintEl.textContent = enabled
      ? '声学引擎运行中 · 轻拂或长按释放以激发空间和声'
      : explicitlyMuted
      ? PRODUCT_STORY.acousticChamber.mutedPrompt
      : PRODUCT_STORY.acousticChamber.idlePrompt;
  }

  public updateRoomMode(mode: RoomModeState): void {
    const cfg = PRODUCT_STORY.roomTopography.states[mode];
    this.roomToggleBtns.forEach((btn, key) => {
      const active = key === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    this.roomStatusEl.textContent = cfg.statusTag;
    this.roomStatusEl.dataset.mode = mode;
    this.roomHeadlineEl.textContent = cfg.headline;
    this.roomSummaryEl.textContent = cfg.summary;

    this.roomMetricsGridEl.innerHTML = cfg.metrics
      .map(
        (m) => `
        <div class="room-metric-cell">
          <div class="rm-val">${m.value}</div>
          <div class="rm-label">${m.label}</div>
          <div class="rm-note">${m.note}</div>
        </div>
      `
      )
      .join('');
  }

  public updateSilkBand(bandId: SilkBandId): void {
    const band = PRODUCT_STORY.silkMembrane.bands.find((b) => b.id === bandId);
    if (!band) return;

    this.silkBandBtns.forEach((btn, key) => {
      const active = key === bandId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    this.silkRangeEl.textContent = band.bandRange;
    this.silkHeadlineEl.textContent = band.headline;
    this.silkDescEl.textContent = band.description;

    this.silkMetricsEl.innerHTML = band.metrics
      .map(
        (m) => `
        <div class="band-metric-cell">
          <div class="bm-val">${m.value}</div>
          <div class="bm-label">${m.label}</div>
        </div>
      `
      )
      .join('');

    // Move SVG highlight marker along the 12 Hz - 48 kHz curve
    const xPos = 42 + band.focusNorm * 332;
    const yPos = band.id === 'sub' ? 40 : band.id === 'mid' ? 38 : 40;
    this.silkHighlightBandEl.setAttribute('x', (xPos - 48).toFixed(1));
    this.silkFocusDotEl.setAttribute('cx', xPos.toFixed(1));
    this.silkFocusDotEl.setAttribute('cy', String(yPos));
    this.silkFocusRingEl.setAttribute('cx', xPos.toFixed(1));
    this.silkFocusRingEl.setAttribute('cy', String(yPos));
    this.silkFocusLabelEl.setAttribute('x', xPos.toFixed(1));
    this.silkFocusLabelEl.setAttribute('y', '22');
    this.silkFocusLabelEl.setAttribute('text-anchor', 'middle');
    this.silkFocusLabelEl.textContent = `${band.tabFreq} · ${band.tabName}`;
  }

  public updateChamberPreset(presetId: ChamberPresetId): void {
    const preset = PRODUCT_STORY.acousticChamber.presets.find((p) => p.id === presetId);
    if (!preset) return;

    this.chamberPresetBtns.forEach((btn, key) => {
      const active = key === presetId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    this.chamberDescEl.textContent = `${preset.name}（${preset.rt60}）：${preset.description}`;
  }

  public updateChamberTelemetry(noteName: string, freqHz: number): void {
    this.chamberNoteEl.textContent = `${noteName} · ${freqHz.toFixed(1)} Hz`;
  }
}
