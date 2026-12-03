import { ProjectRecord } from '../content/projectsData';
import { SpatialGalleryGL } from '../gl/spatialGalleryGL';
import { escapeHtml } from '../utils/dom';
import { FilterState } from './livingGrid';

type ScaleSortOrder = 'height' | 'number';

export class ScaleComparisonView {
  private root: HTMLElement;
  private projects: ProjectRecord[];
  private glEngine: SpatialGalleryGL;
  private onOpenProject: (projectId: string, sourceFrameEl: HTMLElement) => void;

  private sortOrder: ScaleSortOrder = 'height';
  private selectedId: string;
  private matchingIds = new Set<string>();
  private readonly slotId = 'scale-preview-plate';

  private stageEl!: HTMLElement;
  private previewFrameEl!: HTMLElement;
  private previewImgEl!: HTMLImageElement;
  private previewHudExtEl!: HTMLElement;
  private previewHudIntEl!: HTMLElement;
  private detailKickerEl!: HTMLElement;
  private detailTitleZhEl!: HTMLElement;
  private detailTitleEnEl!: HTMLElement;
  private detailElevEl!: HTMLElement;
  private detailAreaEl!: HTMLElement;
  private detailAreaBarEl!: HTMLElement;
  private detailSpanEl!: HTMLElement;
  private detailPremiseEl!: HTMLElement;
  private detailCtaBtn!: HTMLButtonElement;
  private sortBtns: HTMLButtonElement[] = [];

  constructor(
    root: HTMLElement,
    projects: ProjectRecord[],
    glEngine: SpatialGalleryGL,
    onOpenProject: (projectId: string, sourceFrameEl: HTMLElement) => void
  ) {
    this.root = root;
    this.projects = projects;
    this.glEngine = glEngine;
    this.onOpenProject = onOpenProject;

    const initialList = this.getOrderedProjects();
    this.selectedId = initialList[0]?.id ?? projects[0]?.id ?? '';
    this.matchingIds = new Set(projects.map((p) => p.id));

    this.mount();
    this.renderSvg();
    this.selectProject(this.selectedId, false);
  }

  private mount(): void {
    this.root.innerHTML = `
      <div class="scale-comparison-shell">
        <div class="scale-inspector-band">
          <button type="button" class="scale-preview-card" aria-label="点击步入当前选中建筑专论">
            <div class="scale-preview-frame" id="scale-preview-frame">
              <img class="scale-preview-img" src="" alt="" decoding="async" />
              <div class="tile-threshold-hud mono-num" aria-hidden="true">
                <span class="hud-ext is-on">EXTERIOR</span>
                <span class="hud-sep">|</span>
                <span class="hud-int">INTERIOR THRESHOLD</span>
              </div>
            </div>
          </button>

          <div class="scale-inspector-readout">
            <div class="scale-inspector-top">
              <span class="mono-tag scale-kicker"></span>
              <div class="scale-sort-group" role="group" aria-label="尺度轴排列方式">
                <button type="button" class="scale-sort-btn is-active" data-scale-sort="height">按高度递增</button>
                <button type="button" class="scale-sort-btn" data-scale-sort="number">按编号 01–06</button>
              </div>
            </div>

            <div class="scale-title-block">
              <h3 class="scale-title-zh"></h3>
              <p class="scale-title-en"></p>
            </div>

            <div class="scale-metrics-bars">
              <div class="scale-metric-box">
                <span class="scale-metric-label">建筑屋顶相对标高 PEAK ELEVATION</span>
                <span class="scale-metric-val mono-num" id="scale-val-elev"></span>
              </div>
              <div class="scale-metric-box">
                <span class="scale-metric-label">建筑面积 GFA（相对最大体量 14,800 m²）</span>
                <div class="scale-area-row">
                  <span class="scale-metric-val mono-num" id="scale-val-area"></span>
                  <div class="scale-area-track" aria-hidden="true">
                    <div class="scale-area-fill" id="scale-area-fill"></div>
                  </div>
                </div>
              </div>
              <div class="scale-metric-box">
                <span class="scale-metric-label">典型空间跨度与尺度 KEY SPAN</span>
                <span class="scale-metric-val mono-num" id="scale-val-span"></span>
              </div>
            </div>

            <p class="scale-premise"></p>

            <div class="scale-inspector-actions">
              <button type="button" class="submit-commission-btn scale-enter-btn">步入该建筑专论 →</button>
              <span class="scale-hint mono-num">统一垂直水平真比例 · 1.75m 人物参照 · 光标扫过剪影切换建筑</span>
            </div>
          </div>
        </div>

        <div class="scale-diagram-stage" id="scale-diagram-stage"></div>
      </div>
    `;

    this.stageEl = this.root.querySelector('#scale-diagram-stage') as HTMLElement;
    this.previewFrameEl = this.root.querySelector('#scale-preview-frame') as HTMLElement;
    this.previewImgEl = this.root.querySelector('.scale-preview-img') as HTMLImageElement;
    this.previewHudExtEl = this.previewFrameEl.querySelector('.hud-ext') as HTMLElement;
    this.previewHudIntEl = this.previewFrameEl.querySelector('.hud-int') as HTMLElement;

    this.detailKickerEl = this.root.querySelector('.scale-kicker') as HTMLElement;
    this.detailTitleZhEl = this.root.querySelector('.scale-title-zh') as HTMLElement;
    this.detailTitleEnEl = this.root.querySelector('.scale-title-en') as HTMLElement;
    this.detailElevEl = this.root.querySelector('#scale-val-elev') as HTMLElement;
    this.detailAreaEl = this.root.querySelector('#scale-val-area') as HTMLElement;
    this.detailAreaBarEl = this.root.querySelector('#scale-area-fill') as HTMLElement;
    this.detailSpanEl = this.root.querySelector('#scale-val-span') as HTMLElement;
    this.detailPremiseEl = this.root.querySelector('.scale-premise') as HTMLElement;
    this.detailCtaBtn = this.root.querySelector('.scale-enter-btn') as HTMLButtonElement;
    this.sortBtns = Array.from(this.root.querySelectorAll<HTMLButtonElement>('.scale-sort-btn'));

    const first = this.projects[0];
    if (first) {
      this.glEngine.registerSlot({
        id: this.slotId,
        el: this.previewFrameEl,
        kind: 'aperture-preview',
        extSrc: first.exteriorImage,
        intSrc: first.interiorImage,
        parallaxStrength: 0.014,
        revealed: true,
        onVeilChange: ({ active }) => {
          this.previewHudExtEl.classList.toggle('is-on', !active);
          this.previewHudIntEl.classList.toggle('is-on', active);
        },
      });
    }

    const openSelected = () => {
      if (this.selectedId) {
        this.onOpenProject(this.selectedId, this.previewFrameEl);
      }
    };

    this.root.querySelector('.scale-preview-card')?.addEventListener('click', openSelected);
    this.detailCtaBtn.addEventListener('click', openSelected);

    this.sortBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = btn.dataset.scaleSort as ScaleSortOrder;
        if (order === this.sortOrder) return;
        this.sortOrder = order;
        this.sortBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.scaleSort === order));
        this.renderSvg();
      });
    });
  }

  private getOrderedProjects(): ProjectRecord[] {
    if (this.sortOrder === 'number') {
      return [...this.projects];
    }
    return [...this.projects].sort(
      (a, b) => a.scaleMetrics.heightMeters - b.scaleMetrics.heightMeters
    );
  }

  public applyFilter(filter: FilterState): number {
    const matching = this.projects.filter((p) => {
      const typeOk = filter.typology === 'all' || p.typology === filter.typology;
      const statusOk = !filter.onlyBuilt || p.status === 'built';
      return typeOk && statusOk;
    });
    this.matchingIds = new Set(matching.map((p) => p.id));

    if (matching.length > 0 && !this.matchingIds.has(this.selectedId)) {
      this.selectProject(matching[0].id, true);
    }
    this.updateSvgHighlights();
    return matching.length;
  }

  private renderSvg(): void {
    const ordered = this.getOrderedProjects();
    const pxPerM = 7.1;
    const datumY = 256;
    const gapM = 4.2;
    const leftPadM = 9.5;
    const rightPadM = 3.5;

    let cursorM = leftPadM;
    const placements = ordered.map((project) => {
      const startM = cursorM;
      cursorM += project.scaleMetrics.widthMeters + gapM;
      return { project, startM };
    });

    const totalWidthM = cursorM - gapM + rightPadM;
    const vbWidth = Math.max(1220, Math.round(totalWidthM * pxPerM));
    const vbHeight = 342;

    const elevTicks = [-5, 0, 5, 10, 15, 20, 25];
    const gridLinesHtml = elevTicks
      .map((m) => {
        const y = datumY - m * pxPerM;
        const isZero = m === 0;
        const label = m === 0 ? '±0.000m' : m > 0 ? `+${m}.0m` : `${m}.0m`;
        return `
          <g class="scale-elev-row ${isZero ? 'is-datum' : ''}">
            <line x1="48" y1="${y.toFixed(1)}" x2="${vbWidth - 14}" y2="${y.toFixed(1)}" />
            <text x="42" y="${(y + 3).toFixed(1)}" text-anchor="end">${label}</text>
          </g>
        `;
      })
      .join('');

    // Reference 1.75m human figure standing on the ±0.000m datum at the origin
    const figH = 1.75 * pxPerM;
    const figX = 56;
    const referenceFigureHtml = `
      <g class="scale-ref-human" aria-label="1.75m 人体尺度标尺">
        <circle cx="${figX}" cy="${(datumY - figH + 1.6).toFixed(1)}" r="1.6" />
        <path d="M${figX - 2.6},${(datumY - figH + 3.8).toFixed(1)} L${figX + 2.6},${(datumY - figH + 3.8).toFixed(1)} L${figX + 1.8},${datumY} L${figX - 1.8},${datumY} Z" />
        <text x="${figX}" y="${datumY + 14}" text-anchor="middle" class="scale-ref-label">1.75m</text>
      </g>
    `;

    const buildingsHtml = placements
      .map(({ project, startM }) => {
        const xOff = startM;
        const toSvg = ([mx, my]: [number, number]) =>
          `${((xOff + mx) * pxPerM).toFixed(1)},${(datumY - my * pxPerM).toFixed(1)}`;

        const groundStr = project.scaleMetrics.groundMeterPoly
          ? `<polyline class="scale-bldg-ground" points="${project.scaleMetrics.groundMeterPoly.map(toSvg).join(' ')}" />`
          : '';

        const waterStr = project.scaleMetrics.waterSegmentMeters
          ? (() => {
              const w = project.scaleMetrics.waterSegmentMeters;
              const wy = (datumY - w.elev * pxPerM).toFixed(1);
              return `<line class="scale-bldg-water" x1="${((xOff + w.x1) * pxPerM).toFixed(1)}" y1="${wy}" x2="${((xOff + w.x2) * pxPerM).toFixed(1)}" y2="${wy}" />`;
            })()
          : '';

        const poches = project.scaleMetrics.pocheMeterPolys
          .map((poly) => `<polygon class="scale-bldg-poche" points="${poly.map(toSvg).join(' ')}" />`)
          .join('');

        const outlines = project.scaleMetrics.outlineMeterPolys
          .map((poly) => `<polyline class="scale-bldg-outline" points="${poly.map(toSvg).join(' ')}" />`)
          .join('');

        const midX = (xOff + project.scaleMetrics.widthMeters * 0.5) * pxPerM;
        const topY = datumY - project.scaleMetrics.heightMeters * pxPerM;
        const leftX = xOff * pxPerM;
        const rightX = (xOff + project.scaleMetrics.widthMeters) * pxPerM;

        const isSelected = project.id === this.selectedId;
        const isMatch = this.matchingIds.has(project.id);

        return `
          <g
            class="scale-bldg-group${isSelected ? ' is-selected' : ''}${!isMatch ? ' is-dimmed' : ''}"
            data-project-id="${escapeHtml(project.id)}"
            tabindex="0"
            role="button"
            aria-label="${escapeHtml(project.number)} ${escapeHtml(project.titleZh)}，高度 +${project.scaleMetrics.heightMeters} 米，面积 ${escapeHtml(project.areaLabel)}"
          >
            <rect
              class="scale-hit-box"
              x="${(leftX - 8).toFixed(1)}"
              y="${Math.max(18, topY - 30).toFixed(1)}"
              width="${(rightX - leftX + 16).toFixed(1)}"
              height="${(datumY - Math.max(18, topY - 30) + 56).toFixed(1)}"
            />

            ${groundStr}
            ${waterStr}
            ${poches}
            ${outlines}

            <!-- Peak height callout line -->
            <line
              class="scale-peak-tick"
              x1="${midX.toFixed(1)}"
              y1="${(topY - 4).toFixed(1)}"
              x2="${midX.toFixed(1)}"
              y2="${(topY - 16).toFixed(1)}"
            />
            <text
              class="scale-peak-label mono-num"
              x="${midX.toFixed(1)}"
              y="${(topY - 21).toFixed(1)}"
              text-anchor="middle"
            >+${project.scaleMetrics.heightMeters.toFixed(1)}m</text>

            <!-- Base architectural caption -->
            <text
              class="scale-bldg-num mono-num"
              x="${midX.toFixed(1)}"
              y="${vbHeight - 36}"
              text-anchor="middle"
            >${escapeHtml(project.number)} · ${escapeHtml(project.areaLabel)}</text>
            <text
              class="scale-bldg-name"
              x="${midX.toFixed(1)}"
              y="${vbHeight - 19}"
              text-anchor="middle"
            >${escapeHtml(project.titleZh)}</text>
          </g>
        `;
      })
      .join('');

    this.stageEl.innerHTML = `
      <div class="scale-svg-scroll">
        <svg
          class="scale-comparison-svg"
          viewBox="0 0 ${vbWidth} ${vbHeight}"
          role="img"
          aria-label="STUDIO LIMEN 六座建筑作品 1:1 真实物理尺度横比剖面轴线图"
        >
          ${gridLinesHtml}
          ${referenceFigureHtml}
          ${buildingsHtml}
        </svg>
      </div>
    `;

    this.stageEl.querySelectorAll<SVGGElement>('.scale-bldg-group').forEach((g) => {
      const id = g.dataset.projectId;
      if (!id) return;

      g.addEventListener('mouseenter', () => {
        this.selectProject(id, true);
      });
      g.addEventListener('focus', () => {
        this.selectProject(id, true);
      });
      g.addEventListener('click', () => {
        this.selectProject(id, false);
        this.onOpenProject(id, this.previewFrameEl);
      });
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.selectProject(id, false);
          this.onOpenProject(id, this.previewFrameEl);
        }
      });
    });
  }

  private updateSvgHighlights(): void {
    this.stageEl.querySelectorAll<SVGGElement>('.scale-bldg-group').forEach((g) => {
      const id = g.dataset.projectId ?? '';
      g.classList.toggle('is-selected', id === this.selectedId);
      g.classList.toggle('is-dimmed', !this.matchingIds.has(id));
    });
  }

  private selectProject(projectId: string, animateAperture: boolean): void {
    const project = this.projects.find((p) => p.id === projectId);
    if (!project) return;

    const changed = this.selectedId !== projectId || !this.previewImgEl.getAttribute('src');
    this.selectedId = projectId;
    this.updateSvgHighlights();

    if (!changed) return;

    this.glEngine.updateSlotMedia(
      this.slotId,
      project.exteriorImage,
      project.interiorImage,
      animateAperture
    );

    this.previewImgEl.src = project.exteriorImage;
    this.previewImgEl.alt = project.exteriorCaption;

    const statusText = project.status === 'built' ? '已建成 BUILT' : '建造中 IN PROGRESS';
    this.detailKickerEl.textContent = `${project.number} / 06 · ${project.locationZh} · ${statusText}`;
    this.detailTitleZhEl.textContent = project.titleZh;
    this.detailTitleEnEl.textContent = project.titleEn;

    const depthPart =
      project.scaleMetrics.depthMeters < 0
        ? `（基底 ${project.scaleMetrics.depthMeters.toFixed(1)} m）`
        : '';
    this.detailElevEl.textContent = `+${project.scaleMetrics.heightMeters.toFixed(1)} m${depthPart}`;
    this.detailAreaEl.textContent = project.areaLabel;

    const maxArea = 14800;
    const areaFrac = Math.max(0.035, Math.min(1, project.areaSqm / maxArea));
    this.detailAreaBarEl.style.transform = `scaleX(${areaFrac.toFixed(4)})`;

    this.detailSpanEl.textContent = project.scaleMetrics.dimensionSummary;
    this.detailPremiseEl.textContent = project.premise;
  }

  public dispose(): void {
    this.glEngine.unregisterSlot(this.slotId);
  }
}
