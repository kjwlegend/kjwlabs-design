import './styles/main.css';
import { PRACTICE_IDENTITY } from './content/practiceData';
import {
  HERO_SLIDES,
  PROJECTS,
  ProjectTypology,
  TYPOLOGY_FILTERS,
} from './content/projectsData';
import { SpatialGalleryGL } from './gl/spatialGalleryGL';
import { escapeHtml, prefersReducedMotion, qs } from './utils/dom';
import { ArchitecturalSmoothScroll } from './utils/smoothScroll';
import { ArchitecturalSoundscape } from './utils/soundscape';
import { ArchiveIndexView } from './views/archiveIndex';
import { FilterState, LivingGridView } from './views/livingGrid';
import { PracticeSectionView } from './views/practiceSection';
import { ProjectMonographView } from './views/projectMonograph';
import { ScaleComparisonView } from './views/scaleComparison';

type ViewMode = 'spatial' | 'index' | 'scale';

class StudioLimenSpatialApp {
  private appRoot: HTMLElement;
  private galleryShell!: HTMLElement;
  private monographRoot!: HTMLElement;
  private livingGridRoot!: HTMLElement;
  private archiveIndexRoot!: HTMLElement;
  private scaleRoot!: HTMLElement;

  private smoothScroll!: ArchitecturalSmoothScroll;
  private soundscape!: ArchitecturalSoundscape;
  private glEngine!: SpatialGalleryGL;

  private livingGrid!: LivingGridView;
  private archiveIndex!: ArchiveIndexView;
  private scaleView!: ScaleComparisonView;
  private monographView!: ProjectMonographView;

  private viewMode: ViewMode = 'spatial';
  private filter: FilterState = { typology: 'all', onlyBuilt: false };
  private activeProjectId: string | null = null;
  private lastSourceKind: 'hero' | 'grid' | 'other' = 'grid';
  private isTransitioning = false;
  private savedScrollY = 0;

  private heroSlideBtns: HTMLButtonElement[] = [];
  private heroActiveLabelEl!: HTMLElement;
  private heroActiveLinkBtn!: HTMLButtonElement;
  private heroProgressEl!: HTMLElement;
  private countReadoutEl!: HTMLElement;
  private soundToggleBtn!: HTMLButtonElement;

  constructor(root: HTMLElement) {
    this.appRoot = root;
    this.renderShell();
    this.initEnginesAndViews();
    this.bindHeaderAndFilters();
    this.syncHashRoute();
  }

  private renderShell(): void {
    const typeCounts = new Map<string, number>();
    typeCounts.set('all', PROJECTS.length);
    PROJECTS.forEach((p) => {
      typeCounts.set(p.typology, (typeCounts.get(p.typology) ?? 0) + 1);
    });

    const filterBtnsHtml = TYPOLOGY_FILTERS.map((opt) => {
      const count = String(typeCounts.get(opt.key) ?? 0).padStart(2, '0');
      const isActive = opt.key === 'all';
      return `
        <button
          type="button"
          class="filter-tab${isActive ? ' is-active' : ''}"
          data-typology="${opt.key}"
        >
          <span class="filter-zh">${escapeHtml(opt.labelZh)}</span>
          <span class="filter-en">${escapeHtml(opt.labelEn)}</span>
          <span class="filter-count mono-num">(${count})</span>
        </button>
      `;
    }).join('');

    const heroBtnsHtml = HERO_SLIDES.map((slide, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      return `
        <button
          type="button"
          class="hero-seq-btn${idx === 0 ? ' is-active' : ''}"
          data-slide-idx="${idx}"
          aria-label="切换代表作 ${num}：${escapeHtml(slide.titleZh)}"
        >
          <span class="mono-num">${num}</span>
          <span class="seq-short-title">${escapeHtml(slide.titleZh)}</span>
        </button>
      `;
    }).join('');

    this.appRoot.innerHTML = `
      <header class="top-nav" id="top-nav">
        <div class="top-nav-inner">
          <button type="button" class="brand-link" id="nav-brand-btn" aria-label="返回 STUDIO LIMEN 首页开篇">
            <span class="brand-en">${escapeHtml(PRACTICE_IDENTITY.brandEn)}</span>
            <span class="brand-sep">/</span>
            <span class="brand-zh">${escapeHtml(PRACTICE_IDENTITY.brandZh)}</span>
          </button>

          <nav class="nav-mode-switch" aria-label="作品浏览视角切换">
            <button type="button" class="mode-btn is-active" data-mode="spatial">
              <span>空间网格</span>
              <span class="mode-en">SPATIAL</span>
            </button>
            <span class="mode-divider" aria-hidden="true">/</span>
            <button type="button" class="mode-btn" data-mode="index">
              <span>档案目录</span>
              <span class="mode-en">INDEX</span>
            </button>
            <span class="mode-divider" aria-hidden="true">/</span>
            <button type="button" class="mode-btn" data-mode="scale">
              <span>尺度对比</span>
              <span class="mode-en">SCALE</span>
            </button>
          </nav>

          <div class="nav-right-links">
            <button type="button" class="nav-anchor-btn" data-jump="section-practice">
              <span>事务所</span>
              <span class="nav-en">PRACTICE</span>
            </button>
            <button type="button" class="nav-anchor-btn" data-jump="section-commission">
              <span>项目委托</span>
              <span class="nav-en">COMMISSION</span>
            </button>
            <button
              type="button"
              class="soundscape-toggle mono-num"
              id="soundscape-toggle"
              aria-pressed="false"
              title="开启或关闭克制的建筑空间声景"
            >
              <span class="sound-dot" aria-hidden="true"></span>
              <span class="sound-label">声景 OFF</span>
            </button>
          </div>
        </div>
      </header>

      <main class="main-stage">
        <div id="gallery-shell" class="gallery-shell">
          <!-- Prologue: Unified WebGL2 Threshold Opening -->
          <section class="threshold-hero" id="threshold-hero" aria-label="空间门槛开篇">
            <div class="hero-stage-container">
              <div class="hero-canvas-frame" id="hero-canvas-frame" role="button" tabindex="0" aria-label="点击步入当前代表作建筑专论">
                <img class="hero-fallback-img" src="${HERO_SLIDES[0]?.exteriorImage ?? ''}" alt="${escapeHtml(HERO_SLIDES[0]?.exteriorCaption ?? '')}" />
                <div class="tile-threshold-hud hero-hud mono-num" aria-hidden="true">
                  <span class="hud-ext is-on">EXTERIOR</span>
                  <span class="hud-sep">|</span>
                  <span class="hud-int">INTERIOR THRESHOLD</span>
                  <span class="hud-pct"></span>
                </div>
              </div>

              <div class="hero-control-bar">
                <div class="hero-active-info">
                  <button type="button" class="hero-active-link" id="hero-active-link">
                    <span class="hero-active-label" id="hero-active-label">01 · ${escapeHtml(HERO_SLIDES[0]?.hero.labelZh ?? '')} — ${escapeHtml(HERO_SLIDES[0]?.hero.labelEn ?? '')}</span>
                    <span class="hero-enter-cue">推门透视 · 步入建筑 →</span>
                  </button>
                </div>

                <div class="hero-seq-controls">
                  <div class="hero-seq-buttons">${heroBtnsHtml}</div>
                  <div class="hero-cycle-track" aria-hidden="true">
                    <div class="hero-cycle-fill" id="hero-cycle-fill"></div>
                  </div>
                </div>
              </div>
            </div>

            <div class="manifesto-band">
              <div class="manifesto-statement">
                <h1 class="manifesto-zh">${escapeHtml(PRACTICE_IDENTITY.manifestoZh)}</h1>
                <p class="manifesto-en">${escapeHtml(PRACTICE_IDENTITY.manifestoEn)}</p>
              </div>
              <div class="manifesto-facts">
                <span class="mono-tag">ARCHITECTURAL ARCHIVE</span>
                <p class="facts-line">${escapeHtml(PRACTICE_IDENTITY.factStrip)}</p>
              </div>
            </div>
          </section>

          <!-- Core Portfolio: Unified Filter Rail + 3 Architectural Perspectives -->
          <section class="portfolio-section" id="portfolio-section" aria-label="建筑作品全集">
            <div class="filter-rail" id="filter-rail">
              <div class="filter-typology-group" role="tablist" aria-label="按建筑类型筛选">
                ${filterBtnsHtml}
              </div>

              <div class="filter-utility-group">
                <div class="status-filter-pills" role="group" aria-label="按建成状态筛选">
                  <button type="button" class="status-pill is-active" data-status-filter="all">全部状态</button>
                  <button type="button" class="status-pill" data-status-filter="built">仅看已建成 Built</button>
                </div>

                <span class="filter-result-readout mono-num" id="filter-result-readout">06 / 06</span>

                <div class="inline-mode-switch" role="group" aria-label="视角切换">
                  <button type="button" class="inline-mode-btn is-active" data-mode="spatial">空间网格</button>
                  <button type="button" class="inline-mode-btn" data-mode="index">档案目录</button>
                  <button type="button" class="inline-mode-btn" data-mode="scale">尺度对比</button>
                </div>
              </div>
            </div>

            <div id="living-grid-root" class="portfolio-view-pane"></div>
            <div id="archive-index-root" class="portfolio-view-pane" hidden></div>
            <div id="scale-comparison-root" class="portfolio-view-pane" hidden></div>
          </section>

          <div id="practice-root"></div>
        </div>

        <div id="monograph-root" class="monograph-shell" hidden></div>
      </main>
    `;

    this.galleryShell = qs(this.appRoot, '#gallery-shell');
    this.monographRoot = qs(this.appRoot, '#monograph-root');
    this.livingGridRoot = qs(this.appRoot, '#living-grid-root');
    this.archiveIndexRoot = qs(this.appRoot, '#archive-index-root');
    this.scaleRoot = qs(this.appRoot, '#scale-comparison-root');
    this.heroActiveLabelEl = qs(this.appRoot, '#hero-active-label');
    this.heroActiveLinkBtn = qs(this.appRoot, '#hero-active-link');
    this.heroProgressEl = qs(this.appRoot, '#hero-cycle-fill');
    this.countReadoutEl = qs(this.appRoot, '#filter-result-readout');
    this.soundToggleBtn = qs(this.appRoot, '#soundscape-toggle');
    this.heroSlideBtns = Array.from(this.appRoot.querySelectorAll<HTMLButtonElement>('.hero-seq-btn'));
  }

  private initEnginesAndViews(): void {
    this.smoothScroll = new ArchitecturalSmoothScroll();
    this.soundscape = new ArchitecturalSoundscape();

    this.glEngine = new SpatialGalleryGL({
      onBeforeRender: (dtMs) => this.smoothScroll.step(dtMs),
      getScrollVelocity: () => this.smoothScroll.getVelocityNorm(),
      onDoorwaySoundCue: (opening) => this.soundscape.playDoorwayVeilCue(opening),
    });

    // Warm preload all 12 building images into GPU texture cache
    const allImages = PROJECTS.flatMap((p) => [p.exteriorImage, p.interiorImage]);
    this.glEngine.preloadImages(allImages);

    const heroFrame = qs<HTMLElement>(this.appRoot, '#hero-canvas-frame');
    const heroFallback = qs<HTMLImageElement>(heroFrame, '.hero-fallback-img');
    const heroHudExt = qs<HTMLElement>(heroFrame, '.hud-ext');
    const heroHudInt = qs<HTMLElement>(heroFrame, '.hud-int');
    const heroHudPct = qs<HTMLElement>(heroFrame, '.hud-pct');

    this.glEngine.registerHeroSlideshow(
      'hero-stage',
      heroFrame,
      HERO_SLIDES.map((s) => ({
        id: s.id,
        extSrc: s.exteriorImage,
        intSrc: s.interiorImage,
        alt: s.exteriorCaption,
        focalX: s.hero.focalX,
        focalY: s.hero.focalY,
      })),
      {
        onSlideChange: (idx) => {
          const slide = HERO_SLIDES[idx];
          if (slide) {
            heroFallback.src = slide.exteriorImage;
            heroFallback.alt = slide.exteriorCaption;
          }
          this.updateHeroSlideUI(idx);
        },
        onProgress: (frac) => {
          this.heroProgressEl.style.transform = `scaleX(${frac.toFixed(4)})`;
        },
        onVeilChange: ({ active, interiorPct }) => {
          heroHudExt.classList.toggle('is-on', !active || interiorPct < 75);
          heroHudInt.classList.toggle('is-on', active);
          heroHudPct.textContent = active && interiorPct > 1 ? ` ${interiorPct}%` : '';
        },
      }
    );

    const openActiveHeroProject = () => {
      const idx = this.glEngine.getHeroActiveIndex('hero-stage');
      const slide = HERO_SLIDES[idx];
      if (slide) this.openProject(slide.id, heroFrame);
    };

    heroFrame.addEventListener('click', openActiveHeroProject);
    heroFrame.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openActiveHeroProject();
      }
    });
    this.heroActiveLinkBtn.addEventListener('click', openActiveHeroProject);

    this.heroSlideBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slideIdx ?? '0');
        this.glEngine.goToHeroSlide('hero-stage', idx);
      });
    });

    this.livingGrid = new LivingGridView(
      this.livingGridRoot,
      PROJECTS,
      this.glEngine,
      (id, frameEl) => this.openProject(id, frameEl),
      () => this.jumpToSection('section-practice')
    );

    this.archiveIndex = new ArchiveIndexView(
      this.archiveIndexRoot,
      PROJECTS,
      this.glEngine,
      (id, frameEl) => this.openProject(id, frameEl)
    );

    this.scaleView = new ScaleComparisonView(
      this.scaleRoot,
      PROJECTS,
      this.glEngine,
      (id, frameEl) => this.openProject(id, frameEl)
    );

    this.monographView = new ProjectMonographView(
      this.monographRoot,
      PROJECTS,
      this.glEngine,
      () => this.closeProject(),
      (id, frameEl) => this.openProject(id, frameEl, true)
    );

    const practiceRoot = qs<HTMLElement>(this.appRoot, '#practice-root');
    new PracticeSectionView(practiceRoot, () => {
      this.smoothScroll.scrollToTarget(0);
    });
  }

  private updateHeroSlideUI(index: number): void {
    const slide = HERO_SLIDES[index];
    if (!slide) return;
    const num = String(index + 1).padStart(2, '0');
    this.heroActiveLabelEl.textContent = `${num} · ${slide.hero.labelZh} — ${slide.hero.labelEn}`;
    this.heroSlideBtns.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === index);
    });
  }

  private bindHeaderAndFilters(): void {
    qs<HTMLButtonElement>(this.appRoot, '#nav-brand-btn').addEventListener('click', () => {
      if (this.activeProjectId) {
        void this.closeProject(true);
      } else {
        this.smoothScroll.scrollToTarget(0);
      }
    });

    this.appRoot.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetMode = btn.dataset.mode as ViewMode;
        if (this.activeProjectId) {
          this.setViewMode(targetMode);
          void this.closeProject(false, 'portfolio-section');
        } else {
          this.setViewMode(targetMode);
        }
      });
    });

    this.appRoot.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.jump;
        if (!targetId) return;
        void this.jumpToSection(targetId);
      });
    });

    this.soundToggleBtn.addEventListener('click', () => {
      const on = this.soundscape.toggle();
      this.soundToggleBtn.classList.toggle('is-on', on);
      this.soundToggleBtn.setAttribute('aria-pressed', String(on));
      const label = this.soundToggleBtn.querySelector('.sound-label');
      if (label) {
        label.textContent = on ? '声景 ON' : '声景 OFF';
      }
    });

    this.appRoot.querySelectorAll<HTMLButtonElement>('.filter-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = (btn.dataset.typology ?? 'all') as 'all' | ProjectTypology;
        if (this.filter.typology === key) return;
        this.filter.typology = key;
        this.syncFilterUI();
      });
    });

    this.appRoot.querySelectorAll<HTMLButtonElement>('[data-status-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const onlyBuilt = btn.dataset.statusFilter === 'built';
        if (this.filter.onlyBuilt === onlyBuilt) return;
        this.filter.onlyBuilt = onlyBuilt;
        this.syncFilterUI();
      });
    });

    window.addEventListener('hashchange', () => this.syncHashRoute());
  }

  private setViewMode(mode: ViewMode): void {
    if (this.viewMode === mode) return;
    this.viewMode = mode;

    this.appRoot.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });

    this.livingGridRoot.hidden = mode !== 'spatial';
    this.archiveIndexRoot.hidden = mode !== 'index';
    this.scaleRoot.hidden = mode !== 'scale';

    if (mode === 'spatial') {
      window.requestAnimationFrame(() => {
        this.livingGrid.revealVisibleImmediately();
      });
    }
  }

  private syncFilterUI(): void {
    this.appRoot.querySelectorAll<HTMLButtonElement>('.filter-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.typology === this.filter.typology);
    });

    this.appRoot.querySelectorAll<HTMLButtonElement>('[data-status-filter]').forEach((btn) => {
      const targetBuilt = btn.dataset.statusFilter === 'built';
      btn.classList.toggle('is-active', targetBuilt === this.filter.onlyBuilt);
    });

    const countGrid = this.livingGrid.applyFilter(this.filter);
    this.archiveIndex.applyFilter(this.filter);
    this.scaleView.applyFilter(this.filter);

    const totalStr = String(PROJECTS.length).padStart(2, '0');
    const countStr = String(countGrid).padStart(2, '0');
    this.countReadoutEl.textContent = `${countStr} / ${totalStr}`;
  }

  private async jumpToSection(sectionId: string): Promise<void> {
    if (this.activeProjectId) {
      await this.closeProject(false, sectionId);
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      this.smoothScroll.scrollToElement(el, 74, false);
    }
  }

  private async openProject(
    projectId: string,
    sourceFrameEl?: HTMLElement | null,
    pushHash = true
  ): Promise<void> {
    if (this.isTransitioning) return;
    const project = PROJECTS.find((p) => p.id === projectId);
    if (!project) return;

    this.isTransitioning = true;
    const isInitialLoad = !this.activeProjectId && !sourceFrameEl;

    if (!this.activeProjectId) {
      this.savedScrollY = this.smoothScroll.getScrollY();
      if (sourceFrameEl?.id === 'hero-canvas-frame') {
        this.lastSourceKind = 'hero';
      } else if (sourceFrameEl?.classList.contains('tile-frame')) {
        this.lastSourceKind = 'grid';
      } else {
        this.lastSourceKind = 'other';
      }
    }

    const fromRect =
      sourceFrameEl && sourceFrameEl.isConnected ? sourceFrameEl.getBoundingClientRect() : null;
    const canPortal =
      Boolean(fromRect && fromRect.width > 20 && fromRect.height > 20) &&
      this.glEngine.isReady() &&
      !prefersReducedMotion();

    this.soundscape.playThresholdTransition(1.0);

    const swapToMonograph = (): HTMLElement | null => {
      this.activeProjectId = project.id;
      this.galleryShell.hidden = true;
      this.monographRoot.hidden = false;

      if (canPortal) {
        this.monographRoot.classList.add('is-portal-entering');
      }

      const targetFrame = this.monographView.render(project.id);
      this.smoothScroll.jumpToImmediate(0);

      if (pushHash) {
        const nextHash = `#project/${project.slug}`;
        if (window.location.hash !== nextHash) {
          window.history.pushState(null, '', nextHash);
        }
      }
      document.title = `${project.number} · ${project.titleZh} — STUDIO LIMEN`;
      return targetFrame;
    };

    if (canPortal && fromRect) {
      window.setTimeout(() => {
        this.monographRoot.classList.remove('is-portal-entering');
      }, 360);

      await this.glEngine.playPortalTransition(
        fromRect,
        project.exteriorImage,
        650,
        swapToMonograph,
        'monograph-ext'
      );
      this.monographRoot.classList.remove('is-portal-entering');
    } else if (isInitialLoad) {
      swapToMonograph();
    } else {
      await this.glEngine.playShutterTransition(() => {
        swapToMonograph();
      });
    }

    this.isTransitioning = false;
  }

  private async closeProject(scrollToTop = false, scrollToId?: string): Promise<void> {
    if (!this.activeProjectId || this.isTransitioning) return;

    const currentProject = PROJECTS.find((p) => p.id === this.activeProjectId);
    if (!currentProject) return;

    this.isTransitioning = true;
    this.soundscape.playThresholdTransition(0.7);

    const openingEl = this.monographView.getOpeningFrameElement();
    const openingRect = openingEl?.getBoundingClientRect() ?? null;
    const vpH = window.innerHeight || 900;
    const openingVisible =
      Boolean(openingRect && openingRect.bottom > 40 && openingRect.top < vpH - 40);

    const swapToGallery = (): HTMLElement | null => {
      this.monographView.clearSlots();
      this.activeProjectId = null;
      this.monographRoot.hidden = true;
      this.monographRoot.classList.remove('is-portal-entering');
      this.galleryShell.hidden = false;
      document.title = 'STUDIO LIMEN · 阈间建筑事务所 · 上海 / 苏黎世';

      if (window.location.hash.startsWith('#project/')) {
        window.history.pushState(null, '', '#top');
      }

      if (scrollToTop) {
        this.smoothScroll.jumpToImmediate(0);
      } else if (scrollToId) {
        const target = document.getElementById(scrollToId);
        if (target) {
          this.smoothScroll.scrollToElement(target, 74, true);
        }
      } else {
        this.smoothScroll.jumpToImmediate(this.savedScrollY);
      }

      if (this.viewMode === 'spatial') {
        this.livingGrid.revealVisibleImmediately();
        if (this.lastSourceKind === 'hero' && this.savedScrollY < 160) {
          return document.getElementById('hero-canvas-frame');
        }
        return this.livingGrid.getFrameElement(currentProject.id);
      }
      return null;
    };

    const allowReversePortal =
      !scrollToTop &&
      !scrollToId &&
      openingVisible &&
      this.viewMode === 'spatial' &&
      this.lastSourceKind !== 'other' &&
      this.glEngine.isReady() &&
      !prefersReducedMotion();

    if (allowReversePortal && openingRect) {
      const targetSlotId =
        this.lastSourceKind === 'hero' && this.savedScrollY < 160
          ? 'hero-stage'
          : `grid-tile-${currentProject.id}`;

      // Probe destination frame rect in current viewport before committing to portal vs shutter
      const probeFrame = swapToGallery();
      const targetRect = probeFrame?.getBoundingClientRect() ?? null;
      const targetVisible =
        Boolean(targetRect && targetRect.bottom > 40 && targetRect.top < vpH - 40);

      if (probeFrame && targetRect && targetVisible) {
        await this.glEngine.playPortalTransition(
          openingRect,
          currentProject.exteriorImage,
          520,
          () => probeFrame,
          targetSlotId
        );
      }
    } else {
      await this.glEngine.playShutterTransition(() => {
        swapToGallery();
      });
    }

    this.isTransitioning = false;
  }

  private syncHashRoute(): void {
    const hash = window.location.hash;
    if (hash.startsWith('#project/')) {
      const slug = hash.slice('#project/'.length);
      const match = PROJECTS.find((p) => p.slug === slug || p.id === slug);
      if (match && match.id !== this.activeProjectId) {
        void this.openProject(match.id, null, false);
      }
    } else if (this.activeProjectId) {
      void this.closeProject(false);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('app');
  if (root) {
    new StudioLimenSpatialApp(root);
  }
});
