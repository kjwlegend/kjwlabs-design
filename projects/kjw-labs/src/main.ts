import './styles.css';
import * as THREE from 'three';
import { CHAPTERS, ResearchProject } from './data/research';
import { FXScene, FrameContext } from './engine/FXScene';
import { ScrollController } from './engine/ScrollController';
import { NukeComposer } from './engine/NukeComposer';
import { Chapter1Singularity } from './scenes/Chapter1Singularity';
import { Chapter2Manifesto } from './scenes/Chapter2Manifesto';
import { Chapter3Research } from './scenes/Chapter3Research';
import { Chapter4Chamber } from './scenes/Chapter4Chamber';
import { Chapter5OpticalArray } from './scenes/Chapter5OpticalArray';
import { Chapter6Convergence } from './scenes/Chapter6Convergence';
import { DetailChamberScene } from './scenes/DetailChamberScene';
import { SoundEngine } from './audio/SoundEngine';
import { UIController } from './ui/UIController';

/**
 * KJW Labs — Main Multi-Scene WebGL2 Orchestrator
 *
 * Architecture:
 * - Single fullscreen WebGL2 canvas (DPR capped at 1.5 for 60fps post-processing headroom)
 * - 6 isolated FXScenes driven by an infinite-loop virtual .FXScroll container
 * - Only renders the active scene (or 2 adjacent scenes during boundary optical transitions)
 * - Unified NukeComposer post-processing pass:
 *   2D Eulerian Navier-Stokes Fluid + Kawase Bloom + Anamorphic Streak + RGB Shift + ACES
 * - Pre-warms all scene shaders during the kinetic radial Preloader
 */
class KjwLabsApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: NukeComposer;
  private readonly scroll: ScrollController;
  private readonly sound: SoundEngine;
  private readonly ui: UIController;

  private readonly chapters: FXScene[];
  private readonly researchScene: Chapter3Research;
  private readonly diffractionScene: Chapter5OpticalArray;
  private readonly detailScene: DetailChamberScene;

  // Reusable zero-GC runtime vectors & colors
  private readonly mouseRaw = new THREE.Vector2(0, 0);
  private readonly mouseSmooth = new THREE.Vector2(0, 0);
  private readonly mousePrev = new THREE.Vector2(0, 0);
  private readonly mouseVel = new THREE.Vector2(0, 0);
  private cursorPx = { x: 0, y: 0 };

  private readonly currentAccent = new THREE.Color('#5be3f5');
  private readonly targetAccent = new THREE.Color('#5be3f5');

  private detailBlend = 0;
  private detailOpen = false;
  private studioOpen = false;
  private overlayDim = 0;

  private width = window.innerWidth;
  private height = window.innerHeight;
  private dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  private lastTime = performance.now();
  private elapsed = 0;
  private lastHoveredId = -1;

  // Preloader state
  private prewarmIndex = 0;
  private preloaderProgress = 0;
  private ready = false;

  constructor() {
    this.canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false, // handled cleanly at 1.5x DPR + soft post-processing
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setClearColor('#03050a', 1);
    this.renderer.autoClear = true;

    const rtW = Math.floor(this.width * this.dpr);
    const rtH = Math.floor(this.height * this.dpr);
    this.composer = new NukeComposer(rtW, rtH);

    // Instantiate all 6 chapters + SPA Detail Optical Chamber
    this.researchScene = new Chapter3Research();
    this.diffractionScene = new Chapter5OpticalArray();
    this.chapters = [
      new Chapter1Singularity(),
      new Chapter2Manifesto(),
      this.researchScene,
      new Chapter4Chamber(),
      this.diffractionScene,
      new Chapter6Convergence(),
    ];
    this.detailScene = new DetailChamberScene();

    this.chapters.forEach((s) => s.resize(rtW, rtH));
    this.detailScene.resize(rtW, rtH);

    this.sound = new SoundEngine();

    const scrollContainer = document.getElementById('FXScroll')!;
    this.scroll = new ScrollController(scrollContainer, (deltaY) => {
      // Scrolling down while Research Detail is open smoothly closes it ("SCROLL TO CLOSE")
      if (this.detailOpen && deltaY > 24) {
        this.ui.closeDetail();
      }
    });

    this.ui = new UIController(this.sound, {
      onNavigateChapter: (idx, localProgress = 0.08) => {
        this.scroll.setLocked(false);
        this.scroll.scrollToChapter(idx, localProgress);
      },
      onFilterChange: (category, matchedIds) => {
        this.researchScene.setFilter(category, matchedIds);
      },
      onSelectOpticalReel: (reelIndex) => {
        this.diffractionScene.setReel(reelIndex, true);
      },
      onStepOpticalReel: (delta) => {
        this.diffractionScene.stepReel(delta);
      },
      onToggleReelAuto: () => this.diffractionScene.toggleAutoCycle(),
      onOpenDetail: (project: ResearchProject) => {
        this.detailScene.setProject(project);
        this.detailOpen = true;
        this.scroll.setLocked(true);
      },
      onCloseDetail: () => {
        this.detailOpen = false;
        if (!this.studioOpen) this.scroll.setLocked(false);
      },
      onToggleStudio: (open: boolean) => {
        this.studioOpen = open;
        this.scroll.setLocked(open || this.detailOpen);
      },
    });

    this.bindInputs();
    this.exposeDebugHandles();
    this.loop(performance.now());
  }

  private bindInputs(): void {
    window.addEventListener('resize', () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.width, this.height, false);
      const rtW = Math.floor(this.width * this.dpr);
      const rtH = Math.floor(this.height * this.dpr);
      this.composer.resize(rtW, rtH);
      this.chapters.forEach((s) => s.resize(rtW, rtH));
      this.detailScene.resize(rtW, rtH);
      this.scroll.measure();
    });

    window.addEventListener('pointermove', (e) => {
      this.cursorPx.x = e.clientX;
      this.cursorPx.y = e.clientY;
      this.mouseRaw.x = (e.clientX / Math.max(this.width, 1)) * 2 - 1;
      this.mouseRaw.y = -(e.clientY / Math.max(this.height, 1)) * 2 + 1;
    }, { passive: true });

    // Click on 3D Research Cards inside Chapter 3
    window.addEventListener('click', (e) => {
      if (this.ui.isOverlayOpen()) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, input, form, .NavCapsuleWrap, .TopLeftHUD, .ChatDOM, .ChapterRail')) {
        return;
      }
      if (this.researchScene.hoveredProject) {
        this.sound.playChime(780, 0.055);
        this.ui.openDetail(this.researchScene.hoveredProject);
      }
    });
  }

  /** Exposes lightweight diagnostic handle for verification */
  private exposeDebugHandles(): void {
    (window as unknown as Record<string, unknown>).__KJW_LABS__ = {
      chapters: CHAPTERS,
      scrollToChapter: (i: number, p = 0.1) => this.scroll.scrollToChapter(i, p),
      setOpticalReel: (idx: number) => this.diffractionScene.setReel(idx, true),
      setChapter5Video: (videoEl: HTMLVideoElement | null) =>
        this.diffractionScene.setVideoSource(videoEl),
      openProject: (idx: number) => {
        const proj = this.researchScene.nearestProject;
        this.ui.openDetail(proj);
      },
      getState: () => ({
        ready: this.ready,
        currentY: this.scroll.currentY,
        detailOpen: this.detailOpen,
        studioOpen: this.studioOpen,
      }),
    };
  }

  private stepPreloader(dt: number): void {
    const allScenes: FXScene[] = [...this.chapters, this.detailScene];
    if (this.prewarmIndex < allScenes.length) {
      allScenes[this.prewarmIndex].prewarm(this.renderer);
      this.prewarmIndex++;
    }
    const targetP = this.prewarmIndex / allScenes.length;
    this.preloaderProgress += (targetP - this.preloaderProgress) * Math.min(1, dt * 6.5);

    this.ui.renderPreloader(Math.min(1, this.preloaderProgress), this.elapsed);

    if (this.prewarmIndex >= allScenes.length && this.preloaderProgress > 0.985) {
      this.ui.renderPreloader(1, this.elapsed);
      this.ready = true;
      this.ui.finishPreloader();
    }
  }

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (!this.ready) {
      this.stepPreloader(dt);
    }

    // 1. Smooth mouse & advance luminous photonic cursor light trail (zero ink fluid!)
    this.mousePrev.copy(this.mouseSmooth);
    const mLerp = 1 - Math.pow(0.84, dt * 60);
    this.mouseSmooth.lerp(this.mouseRaw, mLerp);
    this.mouseVel.subVectors(this.mouseSmooth, this.mousePrev);

    const speed = this.mouseVel.length();
    const uvX = this.mouseSmooth.x * 0.5 + 0.5;
    const uvY = this.mouseSmooth.y * 0.5 + 0.5;
    this.composer.updateCursorLight(uvX, uvY, speed, dt);

    // 2. Update 6-Chapter Infinite Scroll State
    const scrollState = this.scroll.update(dt);
    this.sound.modulateByScroll(scrollState.velocity);

    // Smooth overlay & detail crossfade blends
    const blendLerp = Math.min(1, dt * 9.5);
    this.detailBlend += ((this.detailOpen ? 1 : 0) - this.detailBlend) * blendLerp;
    this.overlayDim += ((this.studioOpen ? 1 : 0) - this.overlayDim) * blendLerp;

    const rtW = Math.floor(this.width * this.dpr);
    const rtH = Math.floor(this.height * this.dpr);
    const baseCtx: FrameContext = {
      time: this.elapsed,
      dt,
      chapterProgress: scrollState.chapterProgress,
      globalProgress: scrollState.globalProgress,
      scrollVelocity: scrollState.velocity,
      mouse: this.mouseSmooth,
      mouseVelocity: this.mouseVel,
      width: rtW,
      height: rtH,
      aspect: this.width / Math.max(this.height, 1),
      renderer: this.renderer,
    };

    // 3. Render only active FXScene(s) into offscreen FBOs
    let isTransitioning = false;
    let transitionMix = 0;
    let transitionMode = 1;

    if (this.detailBlend > 0.01) {
      // Transitioning into or showing the SPA Research Detail 3D Chamber
      const bgScene = this.chapters[scrollState.chapterIndex];
      if (this.detailBlend < 0.99) {
        bgScene.update(baseCtx);
        bgScene.render(this.renderer, this.composer.sceneRT_A);
        this.detailScene.update(baseCtx);
        this.detailScene.render(this.renderer, this.composer.sceneRT_B);
        isTransitioning = true;
        transitionMix = this.detailBlend;
        transitionMode = 0; // Hexagonal optical portal reveal into Detail Chamber!
      } else {
        this.detailScene.update(baseCtx);
        this.detailScene.render(this.renderer, this.composer.sceneRT_A);
      }
      this.targetAccent.copy(this.detailScene.accentColor);
    } else if (scrollState.transition.active) {
      const fromScene = this.chapters[scrollState.transition.fromIndex];
      const toScene = this.chapters[scrollState.transition.toIndex];

      baseCtx.chapterProgress = scrollState.transition.fromProgress;
      fromScene.update(baseCtx);
      fromScene.render(this.renderer, this.composer.sceneRT_A);

      baseCtx.chapterProgress = scrollState.transition.toProgress;
      toScene.update(baseCtx);
      toScene.render(this.renderer, this.composer.sceneRT_B);

      isTransitioning = true;
      transitionMix = scrollState.transition.mix;
      // Distinct spatial domain mask per chapter boundary for sovereign 3D "territory" feel!
      // 0->1: Hex Portal | 1->2: Diagonal Up-Right | 2->3: Counter-Diagonal | 3->4: Diagonal Up-Right | 4->5: Optical Shutter
      const modeByFrom = [0, 1, 2, 1, 3];
      transitionMode = modeByFrom[scrollState.transition.fromIndex] ?? 1;
      this.targetAccent.copy(fromScene.accentColor).lerp(toScene.accentColor, transitionMix);
    } else {
      const activeScene = this.chapters[scrollState.chapterIndex];
      activeScene.update(baseCtx);
      activeScene.render(this.renderer, this.composer.sceneRT_A);
      this.targetAccent.copy(activeScene.accentColor);
    }

    // Play delicate audio ping on hovering a new 3D Research Card
    const hovered = scrollState.chapterIndex === 2 && !this.ui.isOverlayOpen()
      ? this.researchScene.hoveredProject
      : null;
    const hoveredId = hovered ? hovered.id : -1;
    if (hoveredId >= 0 && hoveredId !== this.lastHoveredId) {
      this.sound.playChime(540 + hoveredId * 48, 0.032);
    }
    this.lastHoveredId = hoveredId;

    // Restrained luminous optical cursor FX (softened over Detail/Studio overlays so reading stays clean)
    const cursorScale = this.detailOpen || this.studioOpen ? 0.25 : 1.0;

    // 4. Smoothly interpolate global ambient theme color & execute NukeComposer
    this.currentAccent.lerp(this.targetAccent, Math.min(1, dt * 4.5));
    this.composer.compose(this.renderer, {
      isTransitioning,
      transitionMix,
      transitionMode,
      time: this.elapsed,
      scrollDelta: scrollState.velocity,
      cursorScale,
      uiColor: this.currentAccent,
      uiBlend: scrollState.chapterIndex === 2 || this.detailOpen ? 0.55 : 0.28,
      overlayDim: this.overlayDim,
    });

    // 5. Update Minimal DOM HUD & Audio Waveform
    this.ui.updateHUD({
      chapterIndex: scrollState.chapterIndex,
      chapterProgress: scrollState.chapterProgress,
      accentHex: `#${this.currentAccent.getHexString()}`,
      time: this.elapsed,
      hoveredProject: hovered,
      reelState: this.diffractionScene.getReelState(),
      cursorX: this.cursorPx.x,
      cursorY: this.cursorPx.y,
    });
  };
}

new KjwLabsApp();
