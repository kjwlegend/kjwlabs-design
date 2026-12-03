import { PRACTICE_IDENTITY } from '../content/practiceData';
import { ProjectRecord, ProjectTypology } from '../content/projectsData';
import { SpatialGalleryGL } from '../gl/spatialGalleryGL';
import { escapeHtml, prefersReducedMotion } from '../utils/dom';

export interface FilterState {
  typology: 'all' | ProjectTypology;
  onlyBuilt: boolean;
}

interface TileEntry {
  project: ProjectRecord;
  slotId: string;
  el: HTMLElement;
  frameEl: HTMLElement;
  hudExtEl: HTMLElement;
  hudIntEl: HTMLElement;
  hudPctEl: HTMLElement;
  revealed: boolean;
}

const FILTERED_PLACEMENTS: Array<{ colStart: number; colSpan: number }> = [
  { colStart: 1, colSpan: 7 },
  { colStart: 8, colSpan: 5 },
  { colStart: 2, colSpan: 5 },
  { colStart: 7, colSpan: 6 },
  { colStart: 1, colSpan: 8 },
  { colStart: 9, colSpan: 4 },
];

export class LivingGridView {
  private root: HTMLElement;
  private projects: ProjectRecord[];
  private glEngine: SpatialGalleryGL;
  private onOpenProject: (projectId: string, sourceFrameEl: HTMLElement) => void;
  private onJumpPractice: () => void;

  private gridCanvas!: HTMLElement;
  private noteEl!: HTMLElement;
  private emptyEl!: HTMLElement;
  private tiles: TileEntry[] = [];

  private revealObserver: IntersectionObserver | null = null;
  private flipTimers: number[] = [];

  constructor(
    root: HTMLElement,
    projects: ProjectRecord[],
    glEngine: SpatialGalleryGL,
    onOpenProject: (projectId: string, sourceFrameEl: HTMLElement) => void,
    onJumpPractice: () => void
  ) {
    this.root = root;
    this.projects = projects;
    this.glEngine = glEngine;
    this.onOpenProject = onOpenProject;
    this.onJumpPractice = onJumpPractice;

    this.mount();
    this.setupRevealObserver();
  }

  private mount(): void {
    const columnHeaders = Array.from({ length: 12 }, (_, idx) => {
      const n = String(idx + 1).padStart(2, '0');
      return `<div class="grid-axis-col"><span>${n}</span></div>`;
    }).join('');

    this.root.innerHTML = `
      <div class="living-grid-shell">
        <div class="grid-column-guides" aria-hidden="true">
          ${columnHeaders}
        </div>
        <div class="living-grid-canvas" data-filtered="false"></div>
        <div class="grid-empty-state" hidden>
          <p>当前筛选条件下暂无匹配建筑案例。</p>
        </div>
      </div>
    `;

    this.gridCanvas = this.root.querySelector('.living-grid-canvas') as HTMLElement;
    this.emptyEl = this.root.querySelector('.grid-empty-state') as HTMLElement;

    this.tiles = this.projects.map((project, idx) => {
      const article = document.createElement('article');
      article.className = 'project-tile';
      article.dataset.projectId = project.id;
      article.style.setProperty('--reveal-delay', `${Math.min(idx * 55, 220)}ms`);

      const statusClass = project.status === 'built' ? 'is-built' : 'is-progress';
      const statusText = project.status === 'built' ? '已建成 BUILT' : '建造中 IN PROGRESS';
      const slotId = `grid-tile-${project.id}`;

      article.innerHTML = `
        <button
          type="button"
          class="tile-trigger"
          aria-label="步入建筑：${escapeHtml(project.titleZh)}（${escapeHtml(project.locationZh)}，${escapeHtml(project.areaLabel)}）"
        >
          <div class="tile-frame" style="aspect-ratio: ${project.grid.aspectRatio};">
            <img
              class="tile-img tile-img-ext"
              src="${project.exteriorImage}"
              alt="${escapeHtml(project.exteriorCaption)}"
              loading="${idx < 2 ? 'eager' : 'lazy'}"
              decoding="async"
            />
            <img
              class="tile-img tile-img-int"
              src="${project.interiorImage}"
              alt="${escapeHtml(project.interiorCaption)}"
              loading="lazy"
              decoding="async"
              aria-hidden="true"
            />
            <div class="tile-threshold-hud mono-num" aria-hidden="true">
              <span class="hud-ext is-on">EXTERIOR</span>
              <span class="hud-sep">|</span>
              <span class="hud-int">INTERIOR THRESHOLD</span>
              <span class="hud-pct"></span>
            </div>
          </div>

          <div class="tile-meta">
            <div class="tile-meta-top">
              <div class="tile-title-cluster">
                <span class="tile-index mono-num">${escapeHtml(project.number)}</span>
                <h3 class="tile-title-zh">${escapeHtml(project.titleZh)}</h3>
                <span class="tile-title-en">${escapeHtml(project.titleEn)}</span>
              </div>
              <span class="status-badge ${statusClass}">
                <i class="status-dot" aria-hidden="true"></i>
                <span>${statusText}</span>
              </span>
            </div>

            <div class="tile-meta-bottom">
              <span class="tile-facts">${escapeHtml(project.locationZh)} · ${escapeHtml(project.typologyZh)} · ${escapeHtml(project.areaLabel)} · ${escapeHtml(project.yearLabel)}</span>
              <span class="tile-cue">
                <span class="cue-ext">光标推门透视 · EXT ↔ INT</span>
                <span class="cue-int">门槛光缝已开启 · 步入建筑 →</span>
              </span>
            </div>
          </div>
        </button>
      `;

      const frameEl = article.querySelector('.tile-frame') as HTMLElement;
      const hudExtEl = article.querySelector('.hud-ext') as HTMLElement;
      const hudIntEl = article.querySelector('.hud-int') as HTMLElement;
      const hudPctEl = article.querySelector('.hud-pct') as HTMLElement;
      const trigger = article.querySelector('.tile-trigger') as HTMLButtonElement;

      trigger.addEventListener('click', () => this.onOpenProject(project.id, frameEl));

      // Keyboard focus gently demonstrates doorway threshold for accessibility
      trigger.addEventListener('focus', () => {
        if (trigger.matches(':focus-visible')) {
          this.glEngine.setSlotVeilOverride(slotId, true, 0.65);
        }
      });
      trigger.addEventListener('blur', () => {
        this.glEngine.setSlotVeilOverride(slotId, false);
      });

      this.gridCanvas.appendChild(article);

      const entry: TileEntry = {
        project,
        slotId,
        el: article,
        frameEl,
        hudExtEl,
        hudIntEl,
        hudPctEl,
        revealed: false,
      };

      this.glEngine.registerSlot({
        id: slotId,
        el: frameEl,
        kind: 'doorway-tile',
        extSrc: project.exteriorImage,
        intSrc: project.interiorImage,
        focalX: 0.5,
        focalY: 0.5,
        parallaxStrength: 0.014,
        revealed: false,
        onVeilChange: ({ active, interiorPct }) => {
          article.classList.toggle('is-veil-open', active);
          hudExtEl.classList.toggle('is-on', !active || interiorPct < 75);
          hudIntEl.classList.toggle('is-on', active);
          hudPctEl.textContent = active && interiorPct > 1 ? ` ${interiorPct}%` : '';
        },
      });

      return entry;
    });

    this.noteEl = document.createElement('aside');
    this.noteEl.className = 'grid-philosophy-note';
    this.noteEl.innerHTML = `
      <span class="mono-tag">${escapeHtml(PRACTICE_IDENTITY.gridPhilosophyNote.index)}</span>
      <p class="note-zh">${escapeHtml(PRACTICE_IDENTITY.gridPhilosophyNote.statementZh)}</p>
      <p class="note-en">${escapeHtml(PRACTICE_IDENTITY.gridPhilosophyNote.statementEn)}</p>
      <button type="button" class="text-action-btn">${escapeHtml(PRACTICE_IDENTITY.gridPhilosophyNote.ctaLabel)}</button>
    `;
    const noteBtn = this.noteEl.querySelector('.text-action-btn') as HTMLButtonElement;
    noteBtn.addEventListener('click', () => this.onJumpPractice());
    this.gridCanvas.appendChild(this.noteEl);

    this.applyUnfilteredLayout();
  }

  public getFrameElement(projectId: string): HTMLElement | null {
    const found = this.tiles.find((t) => t.project.id === projectId);
    if (!found || found.el.hidden) return null;
    return found.frameEl;
  }

  private applyUnfilteredLayout(): void {
    this.gridCanvas.dataset.filtered = 'false';
    this.noteEl.hidden = false;

    this.tiles.forEach(({ project, el }) => {
      el.hidden = false;
      el.style.setProperty('--col-start', String(project.grid.colStart));
      el.style.setProperty('--col-span', String(project.grid.colSpan));
      el.dataset.slot = project.number;
    });
  }

  private applyFilteredLayout(matchingIds: Set<string>): void {
    this.gridCanvas.dataset.filtered = 'true';
    this.noteEl.hidden = true;

    let visibleIdx = 0;
    this.tiles.forEach(({ project, el }) => {
      const visible = matchingIds.has(project.id);
      el.hidden = !visible;
      el.removeAttribute('data-slot');

      if (!visible) return;

      let placement = FILTERED_PLACEMENTS[visibleIdx % FILTERED_PLACEMENTS.length];
      if (matchingIds.size === 1) {
        placement =
          project.grid.aspectRatio === '3 / 4'
            ? { colStart: 4, colSpan: 5 }
            : { colStart: 2, colSpan: 9 };
      }

      el.style.setProperty('--col-start', String(placement.colStart));
      el.style.setProperty('--col-span', String(placement.colSpan));
      visibleIdx += 1;
    });
  }

  /**
   * Executes a full FLIP (First-Last-Invert-Play) layout transition while WebGL2
   * continues tracking each animated frame rectangle on every frame.
   */
  public applyFilter(filter: FilterState): number {
    const matching = this.projects.filter((p) => {
      const typeOk = filter.typology === 'all' || p.typology === filter.typology;
      const statusOk = !filter.onlyBuilt || p.status === 'built';
      return typeOk && statusOk;
    });
    const matchingIds = new Set(matching.map((p) => p.id));
    const isFiltered = filter.typology !== 'all' || filter.onlyBuilt;

    this.clearPendingFlipAnimations();

    // 1. FIRST
    const firstRects = new Map<string, { tile: DOMRect; frame: DOMRect }>();
    this.tiles.forEach(({ project, el, frameEl }) => {
      if (!el.hidden) {
        firstRects.set(project.id, {
          tile: el.getBoundingClientRect(),
          frame: frameEl.getBoundingClientRect(),
        });
      }
    });

    // 2. Apply layout
    if (isFiltered) {
      this.applyFilteredLayout(matchingIds);
    } else {
      this.applyUnfilteredLayout();
    }

    this.emptyEl.hidden = matching.length > 0;

    if (prefersReducedMotion()) {
      this.tiles.forEach((tile) => {
        if (!tile.el.hidden) {
          tile.el.classList.add('is-revealed');
          tile.revealed = true;
          this.glEngine.setSlotRevealed(tile.slotId, true, true);
        }
      });
      return matching.length;
    }

    // 3. LAST + INVERT
    const toAnimate: Array<{ el: HTMLElement; frameEl: HTMLElement; entering: boolean }> = [];

    this.tiles.forEach((tile) => {
      const { project, el, frameEl, slotId } = tile;
      if (el.hidden) return;
      el.classList.add('is-revealed');
      tile.revealed = true;
      this.glEngine.setSlotRevealed(slotId, true, true);

      const prev = firstRects.get(project.id);
      if (!prev) {
        el.style.transition = 'none';
        el.style.opacity = '0';
        el.style.transform = 'translate3d(0, 18px, 0)';
        toAnimate.push({ el, frameEl, entering: true });
        return;
      }

      const nextTile = el.getBoundingClientRect();
      const nextFrame = frameEl.getBoundingClientRect();

      const dx = prev.tile.left - nextTile.left;
      const dy = prev.tile.top - nextTile.top;
      const sx = nextFrame.width > 0 ? prev.frame.width / nextFrame.width : 1;
      const sy = nextFrame.height > 0 ? prev.frame.height / nextFrame.height : 1;

      if (
        Math.abs(dx) < 0.5 &&
        Math.abs(dy) < 0.5 &&
        Math.abs(sx - 1) < 0.005 &&
        Math.abs(sy - 1) < 0.005
      ) {
        return;
      }

      el.classList.add('is-flipping');
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;

      frameEl.style.transition = 'none';
      frameEl.style.transformOrigin = 'top left';
      frameEl.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;

      toAnimate.push({ el, frameEl, entering: false });
    });

    void this.gridCanvas.offsetWidth;

    // 4. PLAY
    window.requestAnimationFrame(() => {
      toAnimate.forEach(({ el, frameEl, entering }) => {
        if (entering) {
          el.style.transition =
            'transform 540ms cubic-bezier(0.22, 1, 0.36, 1), opacity 460ms ease';
          el.style.opacity = '1';
          el.style.transform = 'translate3d(0, 0, 0)';
        } else {
          el.style.transition = 'transform 640ms cubic-bezier(0.22, 1, 0.36, 1)';
          el.style.transform = 'translate3d(0, 0, 0)';
          frameEl.style.transition = 'transform 640ms cubic-bezier(0.22, 1, 0.36, 1)';
          frameEl.style.transform = 'scale(1, 1)';
        }
      });

      const timer = window.setTimeout(() => {
        this.clearInlineFlipStyles();
      }, 680);
      this.flipTimers.push(timer);
    });

    return matching.length;
  }

  private clearPendingFlipAnimations(): void {
    this.flipTimers.forEach((id) => window.clearTimeout(id));
    this.flipTimers = [];
    this.clearInlineFlipStyles();
  }

  private clearInlineFlipStyles(): void {
    this.tiles.forEach(({ el, frameEl }) => {
      el.classList.remove('is-flipping');
      el.style.transition = '';
      el.style.transform = '';
      el.style.opacity = '';
      frameEl.style.transition = '';
      frameEl.style.transform = '';
      frameEl.style.transformOrigin = '';
    });
  }

  private setupRevealObserver(): void {
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      this.tiles.forEach((t) => {
        t.el.classList.add('is-revealed');
        t.revealed = true;
        this.glEngine.setSlotRevealed(t.slotId, true, true);
      });
      return;
    }

    this.revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = (entry.target as HTMLElement).dataset.projectId;
          const idx = this.tiles.findIndex((t) => t.project.id === id);
          const tile = idx >= 0 ? this.tiles[idx] : undefined;
          if (tile && !tile.revealed) {
            tile.revealed = true;
            tile.el.classList.add('is-revealed');
            this.glEngine.setSlotRevealed(tile.slotId, true, false, Math.min(idx * 55, 220));
          }
          this.revealObserver?.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    this.tiles.forEach(({ el }) => this.revealObserver?.observe(el));
  }

  public revealVisibleImmediately(): void {
    const vh = window.innerHeight || 900;
    this.tiles.forEach((tile) => {
      if (tile.el.hidden) return;
      const rect = tile.el.getBoundingClientRect();
      if (rect.top < vh * 1.05) {
        tile.revealed = true;
        tile.el.classList.add('is-revealed');
        this.glEngine.setSlotRevealed(tile.slotId, true, false);
      }
    });
  }

  public dispose(): void {
    this.clearPendingFlipAnimations();
    this.revealObserver?.disconnect();
    this.tiles.forEach((t) => this.glEngine.unregisterSlot(t.slotId));
  }
}
