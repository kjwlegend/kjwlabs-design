import { ProjectRecord } from '../content/projectsData';
import { SpatialGalleryGL } from '../gl/spatialGalleryGL';
import { clamp, escapeHtml } from '../utils/dom';
import { attachSectionPlateInteractions, renderSectionDiagramSvg } from './sectionSvg';

export class ProjectMonographView {
  private root: HTMLElement;
  private projects: ProjectRecord[];
  private glEngine: SpatialGalleryGL;
  private onBack: () => void;
  private onSelectProject: (projectId: string, sourceFrameEl?: HTMLElement | null) => void;

  private activeProjectId: string | null = null;
  private keydownHandler: (e: KeyboardEvent) => void;
  private cleanupSectionFn: () => void = () => {};

  private readonly extSlotId = 'monograph-ext';
  private readonly intSlotId = 'monograph-int';
  private readonly nextSlotId = 'monograph-next';

  constructor(
    root: HTMLElement,
    projects: ProjectRecord[],
    glEngine: SpatialGalleryGL,
    onBack: () => void,
    onSelectProject: (projectId: string, sourceFrameEl?: HTMLElement | null) => void
  ) {
    this.root = root;
    this.projects = projects;
    this.glEngine = glEngine;
    this.onBack = onBack;
    this.onSelectProject = onSelectProject;

    this.keydownHandler = (e: KeyboardEvent) => {
      if (!this.activeProjectId || this.root.hidden) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        this.onBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.stepProject(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.stepProject(-1);
      }
    };

    window.addEventListener('keydown', this.keydownHandler);
  }

  private stepProject(delta: number): void {
    if (!this.activeProjectId) return;
    const idx = this.projects.findIndex((p) => p.id === this.activeProjectId);
    if (idx < 0) return;
    const nextIdx = (idx + delta + this.projects.length) % this.projects.length;
    this.onSelectProject(this.projects[nextIdx].id, null);
  }

  public getOpeningFrameElement(): HTMLElement | null {
    return this.root.querySelector<HTMLElement>('#monograph-opening-frame');
  }

  public clearSlots(): void {
    this.cleanupSectionFn();
    this.cleanupSectionFn = () => {};
    this.glEngine.unregisterSlot(this.extSlotId);
    this.glEngine.unregisterSlot(this.intSlotId);
    this.glEngine.unregisterSlot(this.nextSlotId);
  }

  public render(projectId: string): HTMLElement | null {
    this.clearSlots();

    const idx = this.projects.findIndex((p) => p.id === projectId);
    const project = idx >= 0 ? this.projects[idx] : this.projects[0];
    if (!project) return null;

    this.activeProjectId = project.id;
    const totalStr = String(this.projects.length).padStart(2, '0');
    const prevProject = this.projects[(idx - 1 + this.projects.length) % this.projects.length];
    const nextProject = this.projects[(idx + 1) % this.projects.length];

    const statusCls = project.status === 'built' ? 'is-built' : 'is-progress';
    const statusLabel = project.status === 'built' ? '已建成 BUILT' : '建造中 IN PROGRESS';
    const isPortraitExt = project.exteriorAspect === '3 / 4';
    const isPortraitInt = project.interiorAspect === '3 / 4';

    const factRows = project.factSheet
      .map(
        (item) => `
        <div class="fact-row">
          <dt>
            <span class="fact-label-zh">${escapeHtml(item.labelZh)}</span>
            <span class="fact-label-en">${escapeHtml(item.labelEn)}</span>
          </dt>
          <dd>${escapeHtml(item.value)}</dd>
        </div>
      `
      )
      .join('');

    const essayBlocks = project.narrative
      .map(
        (part) => `
        <article class="monograph-essay-block">
          <header class="essay-heading">
            <span class="mono-tag">${escapeHtml(part.index)}</span>
            <h3>${escapeHtml(part.headingZh)}</h3>
            <span class="essay-heading-en">${escapeHtml(part.headingEn)}</span>
          </header>
          <p class="essay-body">${escapeHtml(part.body)}</p>
        </article>
      `
      )
      .join('');

    const firstPresenceHtml = isPortraitExt
      ? `
        <section class="monograph-opening is-portrait-opening">
          <div class="opening-portrait-plate">
            <figure class="pure-plate-figure">
              <div class="pure-plate-frame" id="monograph-opening-frame" style="aspect-ratio: ${project.exteriorAspect};">
                <img src="${project.exteriorImage}" alt="${escapeHtml(project.exteriorCaption)}" />
              </div>
              <figcaption class="plate-caption">${escapeHtml(project.exteriorCaption)}</figcaption>
            </figure>
          </div>

          <div class="opening-portrait-meta">
            <div class="opening-kicker-row">
              <span class="mono-num">${escapeHtml(project.number)} / ${totalStr}</span>
              <span class="status-badge ${statusCls}">
                <i class="status-dot" aria-hidden="true"></i>
                <span>${statusLabel}</span>
              </span>
            </div>
            <h1 class="monograph-title-zh">${escapeHtml(project.titleZh)}</h1>
            <p class="monograph-title-en">${escapeHtml(project.titleEn)}</p>
            <p class="monograph-premise">${escapeHtml(project.premise)}</p>
            <div class="opening-quick-specs">
              <span>${escapeHtml(project.locationZh)}</span>
              <span>${escapeHtml(project.coordinates)}</span>
              <span>${escapeHtml(project.areaLabel)}</span>
              <span>${escapeHtml(project.yearLabel)}</span>
            </div>
          </div>
        </section>
      `
      : `
        <section class="monograph-opening is-landscape-opening">
          <figure class="pure-plate-figure opening-full-plate">
            <div class="pure-plate-frame" id="monograph-opening-frame" style="aspect-ratio: ${project.exteriorAspect};">
              <img src="${project.exteriorImage}" alt="${escapeHtml(project.exteriorCaption)}" />
            </div>
            <figcaption class="plate-caption">${escapeHtml(project.exteriorCaption)}</figcaption>
          </figure>

          <div class="opening-landscape-header">
            <div class="opening-title-col">
              <div class="opening-kicker-row">
                <span class="mono-num">${escapeHtml(project.number)} / ${totalStr}</span>
                <span class="status-badge ${statusCls}">
                  <i class="status-dot" aria-hidden="true"></i>
                  <span>${statusLabel}</span>
                </span>
                <span class="mono-coord">${escapeHtml(project.coordinates)}</span>
              </div>
              <h1 class="monograph-title-zh">${escapeHtml(project.titleZh)}</h1>
              <p class="monograph-title-en">${escapeHtml(project.titleEn)}</p>
            </div>

            <div class="opening-premise-col">
              <p class="monograph-premise">${escapeHtml(project.premise)}</p>
              <div class="opening-quick-specs">
                <span>${escapeHtml(project.locationZh)}</span>
                <span>${escapeHtml(project.typologyZh)}</span>
                <span>${escapeHtml(project.areaLabel)}</span>
                <span>${escapeHtml(project.yearLabel)}</span>
              </div>
            </div>
          </div>
        </section>
      `;

    const relightControlHtml = `
      <div class="relight-control-bar" id="relight-control-bar" aria-label="室内建筑光影时刻重照明调节">
        <div class="relight-telemetry">
          <span class="mono-tag">ARCHITECTURAL RELIGHTING · 实时光影重照明</span>
          <span class="relight-clock-readout mono-num" id="relight-clock-readout">12:00 · 自然漫射天光 · 5600K</span>
        </div>

        <div class="relight-slider-wrap">
          <input
            type="range"
            class="relight-slider"
            id="relight-slider"
            min="0"
            max="100"
            value="50"
            aria-label="连续滑动调节太阳时刻（07:30 晨光 至 18:15 暮色内透）"
          />
          <div class="relight-ticks mono-num" aria-hidden="true">
            <span>07:30</span>
            <span>12:00</span>
            <span>18:15</span>
          </div>
        </div>

        <div class="relight-presets" role="group" aria-label="光影时刻快捷切换">
          <button type="button" class="relight-preset-btn" data-tod="0">
            <span class="mono-num">07:30</span>
            <span>晨光 Morning</span>
          </button>
          <button type="button" class="relight-preset-btn is-active" data-tod="0.5">
            <span class="mono-num">12:00</span>
            <span>自然光 Daylight</span>
          </button>
          <button type="button" class="relight-preset-btn" data-tod="1">
            <span class="mono-num">18:15</span>
            <span>暮色内透 Blue Hour</span>
          </button>
        </div>
      </div>
    `;

    const interiorPlateHtml = isPortraitInt
      ? `
        <div class="sequence-interior-portrait">
          <figure class="pure-plate-figure seq-int-portrait-media">
            <div class="pure-plate-frame relight-plate-frame" id="monograph-interior-frame" style="aspect-ratio: ${project.interiorAspect};">
              <img class="relight-fallback-img" src="${project.interiorImage}" alt="${escapeHtml(project.interiorCaption)}" />
            </div>
            ${relightControlHtml}
          </figure>
          <div class="seq-int-portrait-notes">
            <span class="mono-tag">${escapeHtml(project.sequence.interiorTitleEn)}</span>
            <h3>${escapeHtml(project.sequence.interiorTitleZh)}</h3>
            <p class="seq-plate-desc">${escapeHtml(project.interiorCaption)}</p>
            <p class="seq-plate-tech">${escapeHtml(project.sequence.interiorNote)}</p>
          </div>
        </div>
      `
      : `
        <figure class="pure-plate-figure sequence-interior-full">
          <div class="pure-plate-frame relight-plate-frame" id="monograph-interior-frame" style="aspect-ratio: ${project.interiorAspect};">
            <img class="relight-fallback-img" src="${project.interiorImage}" alt="${escapeHtml(project.interiorCaption)}" />
          </div>
          ${relightControlHtml}
          <figcaption class="plate-caption-split">
            <span><strong>${escapeHtml(project.sequence.interiorTitleZh)}</strong> · ${escapeHtml(project.interiorCaption)}</span>
            <span class="plate-caption-sub">${escapeHtml(project.sequence.interiorNote)}</span>
          </figcaption>
        </figure>
      `;

    this.root.innerHTML = `
      <div class="monograph-sticky-bar">
        <div class="monograph-bar-inner">
          <button type="button" class="monograph-back-btn" data-action="back">
            <span>← 返回作品集</span>
            <span class="bar-sub-en">WORKS</span>
          </button>

          <div class="monograph-bar-center">
            <span class="mono-num">${escapeHtml(project.number)} / ${totalStr}</span>
            <span class="bar-divider">·</span>
            <span class="bar-project-title">${escapeHtml(project.titleZh)}</span>
            <span class="bar-project-en">${escapeHtml(project.titleEn)}</span>
          </div>

          <div class="monograph-bar-nav">
            <button type="button" class="monograph-step-btn" data-step="-1" title="上一座建筑 (←)">
              ← 上一座
            </button>
            <button type="button" class="monograph-step-btn" data-step="1" title="下一座建筑 (→)">
              下一座建筑 →
            </button>
          </div>
        </div>
      </div>

      <article class="monograph-article">
        ${firstPresenceHtml}

        <!-- Part 2: Technical Fact Sheet & 3-Part Architectural Narrative -->
        <section class="monograph-dossier">
          <aside class="dossier-fact-sheet" aria-label="项目建筑技术档案">
            <div class="dossier-block-label">
              <span class="mono-tag">FACT SHEET · 项目档案</span>
            </div>
            <dl class="fact-list">
              ${factRows}
            </dl>
          </aside>

          <div class="dossier-narrative">
            <div class="dossier-block-label">
              <span class="mono-tag">ARCHITECTURAL ESSAY · 设计论述</span>
            </div>
            <div class="essay-stack">
              ${essayBlocks}
            </div>
          </div>
        </section>

        <!-- Part 3: Spatial Walk Sequence & Photo-Based Architectural Relighting -->
        <section class="monograph-sequence">
          <div class="sequence-intro-band">
            <div class="sequence-intro-left">
              <span class="mono-tag">${escapeHtml(project.sequence.approachIndex)} · SPATIAL WALK</span>
              <h2>${escapeHtml(project.sequence.approachTitleZh)}</h2>
              <p class="sequence-en">${escapeHtml(project.sequence.approachTitleEn)}</p>
            </div>

            <div class="sequence-intro-right">
              <p class="sequence-body">${escapeHtml(project.sequence.approachBody)}</p>
              <p class="sequence-threshold-spec mono-num">${escapeHtml(project.sequence.thresholdSpec)}</p>
            </div>
          </div>

          ${interiorPlateHtml}
        </section>

        <!-- Part 4: Scroll-Lofted Monochrome Section Plate SVG + Live Crosshair -->
        <section class="monograph-section-band" id="monograph-section-band" aria-label="建筑空间剖面图">
          ${renderSectionDiagramSvg(project.sectionDiagram, project.id)}
        </section>

        <!-- Part 5: Next Project Threshold -->
        <section class="monograph-next-threshold" aria-label="下一座建筑门槛">
          <div class="next-threshold-head">
            <span class="mono-tag">NEXT ARCHITECTURAL THRESHOLD · 下一座建筑</span>
            <button type="button" class="text-action-btn" data-open-id="${escapeHtml(prevProject.id)}">
              ← 上一案：${escapeHtml(prevProject.number)} ${escapeHtml(prevProject.titleZh)}
            </button>
          </div>

          <button type="button" class="next-threshold-card" data-open-id="${escapeHtml(nextProject.id)}">
            <div class="next-threshold-info">
              <div class="next-threshold-num mono-num">${escapeHtml(nextProject.number)} / ${totalStr}</div>
              <h3 class="next-threshold-title">${escapeHtml(nextProject.titleZh)}</h3>
              <p class="next-threshold-en">${escapeHtml(nextProject.titleEn)}</p>
              <p class="next-threshold-meta">${escapeHtml(nextProject.locationZh)} · ${escapeHtml(nextProject.typologyZh)} · ${escapeHtml(nextProject.areaLabel)} · ${escapeHtml(nextProject.yearLabel)}</p>
              <span class="next-threshold-cta">推门步入下一座建筑 →</span>
            </div>
            <div class="next-threshold-thumb" id="monograph-next-frame">
              <img src="${nextProject.exteriorImage}" alt="${escapeHtml(nextProject.exteriorCaption)}" loading="lazy" />
            </div>
          </button>
        </section>
      </article>
    `;

    // Register WebGL2 slots for Monograph Opening, Relighting Interior, & Next Threshold
    const extFrame = this.root.querySelector<HTMLElement>('#monograph-opening-frame');
    if (extFrame) {
      this.glEngine.registerSlot({
        id: this.extSlotId,
        el: extFrame,
        kind: 'monograph-plate',
        extSrc: project.exteriorImage,
        parallaxStrength: 0.012,
        revealed: true,
      });
    }

    const intFrame = this.root.querySelector<HTMLElement>('#monograph-interior-frame');
    if (intFrame) {
      this.glEngine.registerSlot({
        id: this.intSlotId,
        el: intFrame,
        kind: 'relight-plate',
        extSrc: project.interiorImage,
        relight: project.relight,
        parallaxStrength: 0.012,
        revealed: true,
      });
    }

    const nextFrame = this.root.querySelector<HTMLElement>('#monograph-next-frame');
    if (nextFrame) {
      this.glEngine.registerSlot({
        id: this.nextSlotId,
        el: nextFrame,
        kind: 'doorway-tile',
        extSrc: nextProject.exteriorImage,
        intSrc: nextProject.interiorImage,
        parallaxStrength: 0.014,
        revealed: true,
      });
    }

    // Bind Relighting Controls (Breakthrough 3)
    this.bindRelightingControls(intFrame);

    // Bind Scroll-Lofted Section + Live Crosshair (Breakthrough 5)
    const sectionBand = this.root.querySelector<HTMLElement>('#monograph-section-band');
    if (sectionBand) {
      this.cleanupSectionFn = attachSectionPlateInteractions(sectionBand, project.sectionDiagram);
    }

    // Bind Navigation Actions
    this.root.querySelector('[data-action="back"]')?.addEventListener('click', () => this.onBack());
    this.root.querySelectorAll<HTMLButtonElement>('.monograph-step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.step || '1');
        this.stepProject(delta);
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-open-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const targetId = el.dataset.openId;
        if (!targetId) return;
        const sourceEl = el.classList.contains('next-threshold-card') ? nextFrame : null;
        this.onSelectProject(targetId, sourceEl);
      });
    });

    return extFrame;
  }

  private bindRelightingControls(intFrame: HTMLElement | null): void {
    const slider = this.root.querySelector<HTMLInputElement>('#relight-slider');
    const readout = this.root.querySelector<HTMLElement>('#relight-clock-readout');
    const presetBtns = Array.from(
      this.root.querySelectorAll<HTMLButtonElement>('.relight-preset-btn')
    );
    const fallbackImg = intFrame?.querySelector<HTMLImageElement>('.relight-fallback-img') ?? null;

    if (!slider || !readout) return;

    const formatClockTelemetry = (norm: number): string => {
      // Map [0, 1] across 07:30 (450m) -> 18:15 (1095m)
      const totalMinutes = Math.round(450 + clamp(norm, 0, 1) * (1095 - 450));
      const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
      const mm = String(totalMinutes % 60).padStart(2, '0');

      if (norm < 0.25) {
        return `${hh}:${mm} · 清冽晨间漫射天光 · 6800K`;
      }
      if (norm <= 0.72) {
        return `${hh}:${mm} · 中性自然采光 · 5600K`;
      }
      return `${hh}:${mm} · 暮蓝外环境 × 2900K 琥珀内透`;
    };

    const applyTimeOfDay = (norm: number, immediate: boolean) => {
      const clamped = clamp(norm, 0, 1);
      this.glEngine.setRelightTime(this.intSlotId, clamped, immediate);
      readout.textContent = formatClockTelemetry(clamped);

      if (fallbackImg && !this.glEngine.isReady()) {
        if (clamped < 0.3) {
          fallbackImg.style.filter = 'saturate(0.9) hue-rotate(-6deg) brightness(1.03)';
        } else if (clamped > 0.7) {
          fallbackImg.style.filter = 'contrast(1.06) sepia(0.18) brightness(0.92)';
        } else {
          fallbackImg.style.filter = 'none';
        }
      }

      presetBtns.forEach((btn) => {
        const target = Number(btn.dataset.tod ?? '0.5');
        btn.classList.toggle('is-active', Math.abs(target - clamped) < 0.14);
      });
    };

    slider.addEventListener('input', () => {
      const val = Number(slider.value) / 100;
      applyTimeOfDay(val, true);
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tod = Number(btn.dataset.tod ?? '0.5');
        slider.value = String(Math.round(tod * 100));
        applyTimeOfDay(tod, false);
      });
    });
  }

  public dispose(): void {
    this.clearSlots();
    window.removeEventListener('keydown', this.keydownHandler);
  }
}
