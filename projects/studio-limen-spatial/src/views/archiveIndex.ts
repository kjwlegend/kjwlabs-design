import { ProjectRecord } from '../content/projectsData';
import { SpatialGalleryGL } from '../gl/spatialGalleryGL';
import { escapeHtml } from '../utils/dom';
import { FilterState } from './livingGrid';

type SortKey = 'number' | 'year' | 'area';
type SortDir = 'asc' | 'desc';

export class ArchiveIndexView {
  private root: HTMLElement;
  private projects: ProjectRecord[];
  private glEngine: SpatialGalleryGL;
  private onOpenProject: (projectId: string, sourceFrameEl: HTMLElement) => void;

  private sortKey: SortKey = 'number';
  private sortDir: SortDir = 'asc';
  private activeFilter: FilterState = { typology: 'all', onlyBuilt: false };
  private previewProjectId: string;
  private readonly slotId = 'archive-preview-plate';

  private tbodyEl!: HTMLElement;
  private previewFrameEl!: HTMLElement;
  private previewImgEl!: HTMLImageElement;
  private previewTitleEl!: HTMLElement;
  private previewPremiseEl!: HTMLElement;
  private previewMetaEl!: HTMLElement;
  private previewCoordsEl!: HTMLElement;
  private previewCardEl!: HTMLElement;
  private previewHudExtEl!: HTMLElement;
  private previewHudIntEl!: HTMLElement;
  private sortBtns: Map<SortKey, HTMLButtonElement> = new Map();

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
    this.previewProjectId = projects[0]?.id ?? '';

    this.mount();
    this.renderRows();
    this.updatePreview(this.previewProjectId, false);
  }

  private mount(): void {
    this.root.innerHTML = `
      <div class="archive-index-layout">
        <div class="archive-table-wrap">
          <table class="archive-table" aria-label="阈间建筑作品档案目录">
            <thead>
              <tr>
                <th scope="col" class="col-num">
                  <button type="button" class="sort-header is-active" data-sort="number">
                    <span>№</span><span class="sort-arrow">↑</span>
                  </button>
                </th>
                <th scope="col" class="col-name">项目名称 Project</th>
                <th scope="col" class="col-loc">地点 Location</th>
                <th scope="col" class="col-type">类型 Typology</th>
                <th scope="col" class="col-area">
                  <button type="button" class="sort-header" data-sort="area">
                    <span>建筑面积 GFA</span><span class="sort-arrow">↕</span>
                  </button>
                </th>
                <th scope="col" class="col-year">
                  <button type="button" class="sort-header" data-sort="year">
                    <span>年份 Year</span><span class="sort-arrow">↕</span>
                  </button>
                </th>
                <th scope="col" class="col-status">状态 Status</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>

        <aside class="archive-preview-column" aria-label="目录项目预览">
          <div class="archive-preview-sticky">
            <button type="button" class="archive-preview-card" aria-label="点击进入预览建筑项目">
              <div class="archive-preview-frame">
                <img class="archive-preview-img" src="" alt="" decoding="async" />
                <div class="tile-threshold-hud mono-num" aria-hidden="true">
                  <span class="hud-ext is-on">EXT</span>
                  <span class="hud-sep">|</span>
                  <span class="hud-int">INT VEIL</span>
                </div>
              </div>
              <div class="archive-preview-meta">
                <div class="archive-preview-top">
                  <span class="archive-preview-coords mono-num"></span>
                  <span class="archive-preview-enter">步入建筑 →</span>
                </div>
                <h3 class="archive-preview-title"></h3>
                <p class="archive-preview-facts"></p>
                <p class="archive-preview-premise"></p>
              </div>
            </button>
          </div>
        </aside>
      </div>
    `;

    this.tbodyEl = this.root.querySelector('tbody') as HTMLElement;
    this.previewCardEl = this.root.querySelector('.archive-preview-card') as HTMLElement;
    this.previewFrameEl = this.root.querySelector('.archive-preview-frame') as HTMLElement;
    this.previewImgEl = this.root.querySelector('.archive-preview-img') as HTMLImageElement;
    this.previewTitleEl = this.root.querySelector('.archive-preview-title') as HTMLElement;
    this.previewPremiseEl = this.root.querySelector('.archive-preview-premise') as HTMLElement;
    this.previewMetaEl = this.root.querySelector('.archive-preview-facts') as HTMLElement;
    this.previewCoordsEl = this.root.querySelector('.archive-preview-coords') as HTMLElement;
    this.previewHudExtEl = this.previewFrameEl.querySelector('.hud-ext') as HTMLElement;
    this.previewHudIntEl = this.previewFrameEl.querySelector('.hud-int') as HTMLElement;

    const initial = this.projects[0];
    if (initial) {
      this.glEngine.registerSlot({
        id: this.slotId,
        el: this.previewFrameEl,
        kind: 'aperture-preview',
        extSrc: initial.exteriorImage,
        intSrc: initial.interiorImage,
        parallaxStrength: 0.014,
        revealed: true,
        onVeilChange: ({ active }) => {
          this.previewHudExtEl.classList.toggle('is-on', !active);
          this.previewHudIntEl.classList.toggle('is-on', active);
        },
      });
    }

    this.root.querySelectorAll<HTMLButtonElement>('.sort-header').forEach((btn) => {
      const key = btn.dataset.sort as SortKey;
      this.sortBtns.set(key, btn);
      btn.addEventListener('click', () => this.toggleSort(key));
    });

    this.previewCardEl.addEventListener('click', () => {
      if (this.previewProjectId) {
        this.onOpenProject(this.previewProjectId, this.previewFrameEl);
      }
    });
  }

  private toggleSort(key: SortKey): void {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = key === 'year' || key === 'area' ? 'desc' : 'asc';
    }

    this.sortBtns.forEach((btn, btnKey) => {
      const active = btnKey === this.sortKey;
      btn.classList.toggle('is-active', active);
      const arrowEl = btn.querySelector('.sort-arrow');
      if (arrowEl) {
        arrowEl.textContent = active ? (this.sortDir === 'asc' ? '↑' : '↓') : '↕';
      }
    });

    this.renderRows();
  }

  public applyFilter(filter: FilterState): number {
    this.activeFilter = filter;
    return this.renderRows();
  }

  private getSortedFilteredProjects(): ProjectRecord[] {
    const filtered = this.projects.filter((p) => {
      const typeOk = this.activeFilter.typology === 'all' || p.typology === this.activeFilter.typology;
      const statusOk = !this.activeFilter.onlyBuilt || p.status === 'built';
      return typeOk && statusOk;
    });

    const mult = this.sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (this.sortKey === 'year') return (a.year - b.year) * mult;
      if (this.sortKey === 'area') return (a.areaSqm - b.areaSqm) * mult;
      return a.number.localeCompare(b.number) * mult;
    });
  }

  private renderRows(): number {
    const list = this.getSortedFilteredProjects();

    if (list.length === 0) {
      this.tbodyEl.innerHTML = `
        <tr class="archive-empty-row">
          <td colspan="7">当前筛选条件下暂无符合档案条目。</td>
        </tr>
      `;
      return 0;
    }

    if (!list.some((p) => p.id === this.previewProjectId)) {
      this.previewProjectId = list[0].id;
      this.updatePreview(this.previewProjectId, false);
    }

    this.tbodyEl.innerHTML = list
      .map((p) => {
        const isActive = p.id === this.previewProjectId;
        const statusCls = p.status === 'built' ? 'is-built' : 'is-progress';
        const statusText = p.status === 'built' ? '已建成 Built' : '建造中 In Progress';
        return `
          <tr
            class="archive-row${isActive ? ' is-previewed' : ''}"
            data-id="${escapeHtml(p.id)}"
            tabindex="0"
            role="button"
            aria-label="${escapeHtml(p.titleZh)}（${escapeHtml(p.locationZh)}），点击查看项目专论"
          >
            <td class="col-num mono-num">${escapeHtml(p.number)}</td>
            <td class="col-name">
              <span class="row-title-zh">${escapeHtml(p.titleZh)}</span>
              <span class="row-title-en">${escapeHtml(p.titleEn)}</span>
            </td>
            <td class="col-loc">${escapeHtml(p.locationZh)}</td>
            <td class="col-type">${escapeHtml(p.typologyZh)}</td>
            <td class="col-area mono-num">${escapeHtml(p.areaLabel)}</td>
            <td class="col-year mono-num">${escapeHtml(p.yearLabel)}</td>
            <td class="col-status">
              <span class="status-badge ${statusCls}">
                <i class="status-dot" aria-hidden="true"></i>
                <span>${statusText}</span>
              </span>
            </td>
          </tr>
        `;
      })
      .join('');

    this.tbodyEl.querySelectorAll<HTMLTableRowElement>('.archive-row').forEach((row) => {
      const id = row.dataset.id;
      if (!id) return;

      row.addEventListener('mouseenter', () => this.updatePreview(id, true));
      row.addEventListener('focus', () => this.updatePreview(id, true));
      row.addEventListener('click', () => {
        this.updatePreview(id, false);
        this.onOpenProject(id, this.previewFrameEl);
      });
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.updatePreview(id, false);
          this.onOpenProject(id, this.previewFrameEl);
        }
      });
    });

    return list.length;
  }

  private updatePreview(projectId: string, animateAperture: boolean): void {
    const project = this.projects.find((p) => p.id === projectId);
    if (!project) return;

    const changed = this.previewProjectId !== projectId || !this.previewImgEl.getAttribute('src');
    this.previewProjectId = projectId;

    this.tbodyEl.querySelectorAll<HTMLTableRowElement>('.archive-row').forEach((row) => {
      row.classList.toggle('is-previewed', row.dataset.id === projectId);
    });

    if (!changed) return;

    this.glEngine.updateSlotMedia(
      this.slotId,
      project.exteriorImage,
      project.interiorImage,
      animateAperture
    );

    if (animateAperture && !this.glEngine.isReady()) {
      this.previewCardEl.classList.remove('is-aperture-flash');
      void this.previewCardEl.offsetWidth;
      this.previewCardEl.classList.add('is-aperture-flash');
    }

    this.previewImgEl.src = project.exteriorImage;
    this.previewImgEl.alt = project.exteriorCaption;
    this.previewCoordsEl.textContent = `${project.number} · ${project.coordinates}`;
    this.previewTitleEl.textContent = `${project.titleZh}  ${project.titleEn}`;
    this.previewMetaEl.textContent = `${project.locationZh} · ${project.typologyZh} · ${project.areaLabel} · ${project.yearLabel}`;
    this.previewPremiseEl.textContent = project.premise;
  }

  public dispose(): void {
    this.glEngine.unregisterSlot(this.slotId);
  }
}
