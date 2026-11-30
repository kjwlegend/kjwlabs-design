import { CHAPTERS, OPTICAL_REELS, RESEARCH_PROJECTS, ResearchProject } from '../data/research';
import { OpticalReelState } from '../scenes/Chapter5OpticalArray';
import { SoundEngine } from '../audio/SoundEngine';

export interface UICallbacks {
  onNavigateChapter: (chapterIndex: number, localProgress?: number) => void;
  onFilterChange: (category: string, matchedIds: Set<number> | null) => void;
  onSelectOpticalReel: (reelIndex: number) => void;
  onStepOpticalReel: (delta: number) => void;
  onToggleReelAuto: () => boolean;
  onOpenDetail: (project: ResearchProject) => void;
  onCloseDetail: () => void;
  onToggleStudio: (open: boolean) => void;
}

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-';

/**
 * Manages all minimal HUD overlays, Preloader radial lattice, character-scramble nav,
 * live capsule audio waveform canvas, interactive Research AI query filter,
 * Detail overlay, and Studio overlay.
 */
export class UIController {
  private readonly callbacks: UICallbacks;
  private readonly sound: SoundEngine;

  // DOM elements
  private readonly preloaderEl = document.getElementById('Preloader')!;
  private readonly preloaderCanvas = document.getElementById('preloader-ring') as HTMLCanvasElement;
  private readonly preloaderPctEl = document.getElementById('preloader-pct')!;
  private readonly chIndexEl = document.getElementById('ChIndex')!;
  private readonly chNameEl = document.getElementById('ChName')!;
  private readonly heroFramingEl = document.getElementById('HeroFraming')!;
  private readonly labProbesHudEl = document.getElementById('LabProbesHUD')!;
  private readonly labProbeSummaryEl = document.getElementById('LabProbeSummary')!;
  private readonly reelCodeEl = document.getElementById('ReelCode')!;
  private readonly reelNameEl = document.getElementById('ReelName')!;
  private readonly reelWlEl = document.getElementById('ReelWl')!;
  private readonly reelProgressFillEl = document.getElementById('ReelProgressFill')!;
  private readonly reelAutoBtnEl = document.getElementById('ReelAutoBtn')!;
  private readonly reelDots = Array.from(document.querySelectorAll<HTMLButtonElement>('.reel-dot'));
  private lastReelIdx = -1;
  private readonly finaleFooterEl = document.getElementById('FinaleFooter')!;
  private readonly chatDomEl = document.getElementById('ChatDOM')!;
  private readonly chatResponseEl = document.getElementById('ChatResponse')!;
  private readonly chatFormEl = document.getElementById('ChatForm') as HTMLFormElement;
  private readonly chatInputEl = document.getElementById('ChatInput') as HTMLInputElement;
  private readonly cursorHintEl = document.getElementById('CardCursorHint')!;
  private readonly waveformCanvas = document.getElementById('nav-waveform') as HTMLCanvasElement;
  private readonly musicPlayerEl = document.getElementById('MusicPlayerDOM')!;
  private readonly mpTrackEl = document.getElementById('MpTrack')!;
  private readonly detailOverlayEl = document.getElementById('DetailOverlay')!;
  private readonly studioOverlayEl = document.getElementById('StudioOverlay')!;
  private readonly railDots = Array.from(document.querySelectorAll<HTMLButtonElement>('.rail-dot'));
  private readonly filterChips = Array.from(document.querySelectorAll<HTMLButtonElement>('.filter-chip'));

  private detailCodeEl = document.getElementById('DetailCode')!;
  private detailTitleEl = document.getElementById('DetailTitle')!;
  private detailTagsEl = document.getElementById('DetailTags')!;
  private detailAbstractEl = document.getElementById('DetailAbstract')!;
  private detailMetricsEl = document.getElementById('DetailMetrics')!;
  private detailArchEl = document.getElementById('DetailArch')!;

  private activeDetail: ResearchProject | null = null;
  private studioOpen = false;
  private lastChapter = -1;
  private lastAccentHex = '';
  private lastAccentTime = -1;
  private lastCursorPointer = false;
  private preloaderDone = false;

  constructor(sound: SoundEngine, callbacks: UICallbacks) {
    this.sound = sound;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  private bindEvents(): void {
    // Brand return-to-top
    document.getElementById('BrandBtn')?.addEventListener('click', () => {
      this.closeAllOverlays();
      this.callbacks.onNavigateChapter(0, 0.0);
      this.sound.playChime(520);
    });

    // Capsule Nav Buttons with kinetic character-scramble hover
    const navResearch = document.getElementById('NavResearch')!;
    const navStudio = document.getElementById('NavStudio')!;
    this.attachScramble(navResearch);
    this.attachScramble(navStudio);

    navResearch.addEventListener('click', () => {
      this.closeAllOverlays();
      this.callbacks.onNavigateChapter(2, 0.06);
      this.sound.playChime(640);
    });

    navStudio.addEventListener('click', () => {
      if (this.activeDetail) this.closeDetail();
      this.setStudioOpen(!this.studioOpen);
      this.sound.playChime(740);
    });

    // Capsule Audio Waveform Toggle & Music Player
    document.getElementById('NavAudio')?.addEventListener('click', () => {
      const on = this.sound.toggle();
      this.musicPlayerEl.classList.toggle('visible', on);
      this.mpTrackEl.textContent = this.sound.currentTrackName;
    });

    document.getElementById('MpPrev')?.addEventListener('click', () => {
      this.mpTrackEl.textContent = this.sound.switchTrack(-1);
    });

    document.getElementById('MpNext')?.addEventListener('click', () => {
      this.mpTrackEl.textContent = this.sound.switchTrack(1);
    });

    // Right Vertical Chapter Rail
    this.railDots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const idx = Number(dot.dataset.target ?? '0');
        this.closeAllOverlays();
        this.callbacks.onNavigateChapter(idx, idx === 0 ? 0.0 : 0.12);
        this.sound.playChime(480 + idx * 65);
      });
    });

    // Research Filter Chips (Chapter 3 Bottom-Left)
    this.filterChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const cat = chip.dataset.cat ?? 'ALL';
        this.filterChips.forEach((c) => c.classList.toggle('active', c === chip));
        this.chatResponseEl.classList.remove('open');
        this.callbacks.onFilterChange(cat, null);
        this.sound.playChime(620);

        if (cat !== 'ALL') {
          const firstMatch = RESEARCH_PROJECTS.find((p) => p.category === cat);
          if (firstMatch) {
            const localP = Math.min(
              0.88,
              Math.max(0.02, firstMatch.id / (RESEARCH_PROJECTS.length - 0.85))
            );
            this.callbacks.onNavigateChapter(2, localP);
          }
        }
      });
    });

    // Interactive AI Research Query Form
    this.chatFormEl.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = this.chatInputEl.value.trim();
      if (!raw) return;
      this.handleQuery(raw);
      this.chatInputEl.value = '';
    });

    // Detail Overlay Buttons
    document.getElementById('DetailCloseBtn')?.addEventListener('click', () => {
      this.closeDetail();
      this.sound.playChime(420);
    });

    document.getElementById('DetailNextBtn')?.addEventListener('click', () => {
      if (!this.activeDetail) return;
      const next = RESEARCH_PROJECTS[(this.activeDetail.id + 1) % RESEARCH_PROJECTS.length];
      this.openDetail(next);
      this.sound.playChime(680);
    });

    // Interactive Chapter 5 Optical Field Reel Indexer (<< Prev / Next >>, Direct Dots & Auto-Cycle)
    document.getElementById('ReelPrevBtn')?.addEventListener('click', () => {
      this.callbacks.onStepOpticalReel(-1);
      this.sound.playChime(500, 0.04);
    });
    document.getElementById('ReelNextBtn')?.addEventListener('click', () => {
      this.callbacks.onStepOpticalReel(1);
      this.sound.playChime(660, 0.04);
    });
    this.reelAutoBtnEl.addEventListener('click', () => {
      const enabled = this.callbacks.onToggleReelAuto();
      this.reelAutoBtnEl.classList.toggle('active', enabled);
      this.reelAutoBtnEl.textContent = enabled ? 'AUTO' : 'HOLD';
      this.sound.playChime(enabled ? 720 : 440, 0.035);
    });
    this.reelDots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const idx = Number(dot.dataset.reel ?? '0');
        this.callbacks.onSelectOpticalReel(idx);
        this.sound.playChime(520 + idx * 65, 0.04);
      });
    });

    // Studio Close & Finale Footer Actions
    document.getElementById('StudioCloseBtn')?.addEventListener('click', () => {
      this.setStudioOpen(false);
      this.sound.playChime(420);
    });

    document.getElementById('FinaleStudioBtn')?.addEventListener('click', () => {
      this.setStudioOpen(true);
      this.sound.playChime(740);
    });

    document.getElementById('FinaleResearchBtn')?.addEventListener('click', () => {
      this.callbacks.onNavigateChapter(2, 0.06);
      this.sound.playChime(640);
    });

    document.getElementById('FinaleTopBtn')?.addEventListener('click', () => {
      this.callbacks.onNavigateChapter(0, 0.0);
      this.sound.playChime(520);
    });

    // Escape closes active overlay; ArrowLeft/Right step Optical Reels when viewing Chapter 5
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeAllOverlays();
      } else if (this.lastChapter === 4 && !this.isOverlayOpen()) {
        if (e.key === 'ArrowRight') {
          this.callbacks.onStepOpticalReel(1);
          this.sound.playChime(660, 0.035);
        } else if (e.key === 'ArrowLeft') {
          this.callbacks.onStepOpticalReel(-1);
          this.sound.playChime(500, 0.035);
        }
      }
    });
  }

  private attachScramble(btn: HTMLElement): void {
    const original = btn.dataset.scramble || btn.textContent || '';
    let rafId = 0;
    btn.addEventListener('mouseenter', () => {
      this.sound.playChime(880, 0.02);
      let frame = 0;
      cancelAnimationFrame(rafId);
      const step = () => {
        frame++;
        const resolved = Math.floor(frame / 2);
        let out = '';
        for (let i = 0; i < original.length; i++) {
          if (i < resolved) {
            out += original[i];
          } else {
            out += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
          }
        }
        btn.textContent = out;
        if (resolved < original.length) {
          rafId = requestAnimationFrame(step);
        } else {
          btn.textContent = original;
        }
      };
      step();
    });
  }

  private handleQuery(query: string): void {
    const q = query.toLowerCase();
    this.sound.playChime(720);

    // Match against research projects
    const matches = RESEARCH_PROJECTS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.abstract.toLowerCase().includes(q) ||
        p.keywords.some((k) => q.includes(k) || k.includes(q))
    );

    if (matches.length > 0) {
      const idSet = new Set(matches.map((m) => m.id));
      this.filterChips.forEach((c) => c.classList.remove('active'));
      this.callbacks.onFilterChange('ALL', idSet);
      const top = matches[0];
      const names = matches.map((m) => m.title).join(', ');
      this.showChatReply(`MATCHED ${matches.length} EXPERIMENT${matches.length > 1 ? 'S' : ''}: ${names}. Focusing on ${top.title} — click card to inspect.`);
      const localP = Math.min(0.9, Math.max(0.05, (top.id + 0.35) / RESEARCH_PROJECTS.length));
      this.callbacks.onNavigateChapter(2, localP);
      return;
    }

    if (q.includes('contact') || q.includes('studio') || q.includes('team') || q.includes('who') || q.includes('kjw')) {
      this.showChatReply('KJW Labs is an independent frontier AI studio exploring world models, neural optics & interpretability. Opening Studio dossier.');
      this.setStudioOpen(true);
      return;
    }

    if (q.includes('reset') || q.includes('all') || q.includes('clear')) {
      this.filterChips.forEach((c) => c.classList.toggle('active', c.dataset.cat === 'ALL'));
      this.callbacks.onFilterChange('ALL', null);
      this.showChatReply('Filter cleared — displaying all 8 active KJW Labs experiments.');
      return;
    }

    this.showChatReply(`No exact archive hit for "${query}". Try "world", "prism", "circuits", "robotics", "audio", or "reset".`);
  }

  private showChatReply(msg: string): void {
    this.chatResponseEl.textContent = msg;
    this.chatResponseEl.classList.add('open');
  }

  /** Renders KJW Labs' original architectural radial lattice preloader */
  public renderPreloader(progress: number, time: number): void {
    if (this.preloaderDone) return;
    const ctx = this.preloaderCanvas.getContext('2d');
    if (!ctx) return;

    const w = this.preloaderCanvas.width;
    const h = this.preloaderCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.clearRect(0, 0, w, h);

    // Concentric geometric radial tick lattice (original radar/tensor design)
    const rings = [52, 68, 84];
    rings.forEach((radius, rIdx) => {
      const ticks = 28 + rIdx * 12;
      const rot = time * (rIdx % 2 === 0 ? 0.4 : -0.28);
      for (let i = 0; i < ticks; i++) {
        const frac = i / ticks;
        if (frac > progress) continue;
        const angle = frac * Math.PI * 2 - Math.PI * 0.5 + rot;
        const x1 = cx + Math.cos(angle) * (radius - 4);
        const y1 = cy + Math.sin(angle) * (radius - 4);
        const x2 = cx + Math.cos(angle) * (radius + 4);
        const y2 = cy + Math.sin(angle) * (radius + 4);

        ctx.strokeStyle = rIdx === 1
          ? `rgba(245, 185, 107, ${0.45 + 0.5 * frac})`
          : `rgba(91, 227, 245, ${0.32 + 0.65 * frac})`;
        ctx.lineWidth = rIdx === 2 ? 1.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    });

    this.preloaderPctEl.textContent = String(Math.round(progress * 100)).padStart(2, '0');
  }

  public finishPreloader(): void {
    this.preloaderDone = true;
    this.preloaderEl.classList.add('hidden');
  }

  private safeSetHash(hash: string): void {
    try {
      if (window.location.protocol !== 'file:') {
        history.replaceState(null, '', hash);
      }
    } catch {
      // Ignore History API restrictions when opened directly via file://
    }
  }

  public openDetail(project: ResearchProject): void {
    this.activeDetail = project;
    this.setStudioOpen(false);
    this.detailCodeEl.textContent = project.code;
    this.detailTitleEl.textContent = project.title;
    this.detailTagsEl.textContent = `${project.year}  /  ${project.category}  /  KJW LABS`;
    this.detailAbstractEl.textContent = project.abstract;
    this.detailArchEl.textContent = project.architecture;
    this.detailMetricsEl.innerHTML = project.metrics
      .map(
        (m) =>
          `<div class="metric-box"><span class="metric-val">${m.value}</span><span class="metric-lbl">${m.label}</span></div>`
      )
      .join('');

    this.detailOverlayEl.classList.add('open');
    this.detailOverlayEl.setAttribute('aria-hidden', 'false');
    this.callbacks.onOpenDetail(project);
    this.safeSetHash(`#/research/${project.slug}`);
  }

  public closeDetail(): void {
    if (!this.activeDetail) return;
    this.activeDetail = null;
    this.detailOverlayEl.classList.remove('open');
    this.detailOverlayEl.setAttribute('aria-hidden', 'true');
    this.callbacks.onCloseDetail();
    this.safeSetHash('#/research');
  }

  public setStudioOpen(open: boolean): void {
    this.studioOpen = open;
    this.studioOverlayEl.classList.toggle('open', open);
    this.studioOverlayEl.setAttribute('aria-hidden', String(!open));
    this.callbacks.onToggleStudio(open);
    if (open) {
      this.safeSetHash('#/studio');
    } else if (this.lastChapter >= 0) {
      this.safeSetHash(`#/${CHAPTERS[this.lastChapter].id}`);
    }
  }

  public closeAllOverlays(): void {
    if (this.activeDetail) this.closeDetail();
    if (this.studioOpen) this.setStudioOpen(false);
  }

  public isOverlayOpen(): boolean {
    return this.activeDetail !== null || this.studioOpen;
  }

  /** Syncs CSS accent theme, chapter telemetry, ScrollPrompt, ChatDOM, and live audio waveform */
  public updateHUD(params: {
    chapterIndex: number;
    chapterProgress: number;
    accentHex: string;
    time: number;
    hoveredProject: ResearchProject | null;
    reelState: OpticalReelState;
    cursorX: number;
    cursorY: number;
  }): void {
    // Sync dynamic CSS accent custom properties only when changed (throttled to avoid per-frame :root style recalc!)
    if (params.accentHex !== this.lastAccentHex && params.time - this.lastAccentTime > 0.08) {
      const hex = params.accentHex.replace('#', '');
      if (hex.length === 6) {
        this.lastAccentHex = params.accentHex;
        this.lastAccentTime = params.time;
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const root = document.documentElement.style;
        root.setProperty('--ui-accent', params.accentHex);
        root.setProperty('--ui-accent-rgb', `${r}, ${g}, ${b}`);
      }
    }

    // Update Chapter Telemetry & Hash Route on chapter transitions
    if (params.chapterIndex !== this.lastChapter) {
      this.lastChapter = params.chapterIndex;
      const ch = CHAPTERS[params.chapterIndex];
      this.chIndexEl.textContent = String(params.chapterIndex + 1).padStart(2, '0');
      this.chNameEl.textContent = ch.name;
      this.railDots.forEach((d, i) => d.classList.toggle('active', i === params.chapterIndex));
      if (!this.isOverlayOpen()) {
        this.safeSetHash(`#/${ch.id}`);
      }
    }

    // Show Hero Framing in early Chapter 1; show Finale Footer when settling into Chapter 6!
    const showHero =
      params.chapterIndex === 0 && params.chapterProgress < 0.24 && !this.isOverlayOpen();
    this.heroFramingEl.classList.toggle('hidden', !showHero);

    // Show Optical Field Reel Indexer HUD during Chapter 5 before optical shutter opens into Chapter 6
    const showLabProbes =
      params.chapterIndex === 4 && params.chapterProgress < 0.74 && !this.isOverlayOpen();
    this.labProbesHudEl.classList.toggle('visible', showLabProbes);

    if (showLabProbes) {
      const rs = params.reelState;
      if (rs.index !== this.lastReelIdx) {
        this.lastReelIdx = rs.index;
        this.reelCodeEl.textContent = `REEL ${String(rs.index + 1).padStart(2, '0')} / ${String(OPTICAL_REELS.length).padStart(2, '0')}`;
        this.reelNameEl.textContent = rs.reel.name;
        this.reelWlEl.textContent = rs.reel.wavelength;
        this.labProbeSummaryEl.textContent = rs.reel.caption;
        this.reelDots.forEach((d, i) => d.classList.toggle('active', i === rs.index));
      }
      this.reelProgressFillEl.style.width = `${(rs.autoProgress * 100).toFixed(1)}%`;
    }

    const showFinale =
      params.chapterIndex === 5 && params.chapterProgress > 0.6 && !this.isOverlayOpen();
    this.finaleFooterEl.classList.toggle('visible', showFinale);

    // Show interactive Research Query panel (ChatDOM) only inside Chapter 3 (Research)
    const showChat = params.chapterIndex === 2 && !this.isOverlayOpen();
    this.chatDomEl.classList.toggle('visible', showChat);

    // Floating hover hint on 3D research cards (avoid redundant DOM cursor writes every frame)
    const showHint = Boolean(params.hoveredProject && params.chapterIndex === 2 && !this.isOverlayOpen());
    this.cursorHintEl.classList.toggle('visible', showHint);
    if (showHint) {
      this.cursorHintEl.style.left = `${params.cursorX}px`;
      this.cursorHintEl.style.top = `${params.cursorY}px`;
    }
    if (showHint !== this.lastCursorPointer) {
      this.lastCursorPointer = showHint;
      document.body.style.cursor = showHint ? 'pointer' : '';
    }

    // Draw live audio waveform inside top-right capsule
    this.drawWaveform(params.time, params.accentHex);
  }

  private drawWaveform(time: number, accentHex: string): void {
    const ctx = this.waveformCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.waveformCanvas.width;
    const h = this.waveformCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const data = this.sound.getWaveform();
    ctx.strokeStyle = this.sound.enabled ? accentHex : 'rgba(215, 232, 255, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();

    if (data && this.sound.enabled) {
      for (let i = 0; i < data.length; i++) {
        const x = (i / (data.length - 1)) * w;
        const v = (data[i] - 128) / 128;
        const env = Math.sin((i / (data.length - 1)) * Math.PI);
        const y = h * 0.5 + v * (h * 0.72) * env;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    } else {
      // Subtle dormant breath line when muted
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const env = Math.sin(u * Math.PI);
        const y = h * 0.5 + Math.sin(u * 10.0 + time * 2.2) * 1.4 * env;
        if (i === 0) ctx.moveTo(u * w, y);
        else ctx.lineTo(u * w, y);
      }
    }
    ctx.stroke();
  }
}
