import { CHAPTERS } from '../data/research';

export interface ChapterSpan {
  index: number;
  top: number;
  height: number;
  bottom: number;
}

export interface ScrollState {
  currentY: number;
  targetY: number;
  velocity: number;
  chapterIndex: number;     // 0..5 primary active chapter
  chapterProgress: number;  // 0..1 within primary chapter
  globalProgress: number;   // 0..1 from Hero top to Finale bottom (clean finite end!)
  /** Wide, smooth spatial transition across every chapter seam */
  transition: {
    active: boolean;
    fromIndex: number;
    toIndex: number;
    fromProgress: number;
    toProgress: number;
    mix: number;            // 0 = pure from, 1 = pure to (smootherstep)
  };
}

/**
 * Finite, bounded 6-chapter smooth-scroll driver (.FXScroll architecture).
 *
 * Unlike an infinite teleport loop, the page begins cleanly at 0% (Chapter 1 Dispersion Prism)
 * and concludes cleanly at 100% (Chapter 6 Synthesis Prism & Studio Finale Footer).
 * Chapter boundaries use wide, overlapping spatial transition windows so adjacent
 * chapters hand off camera motion and light geometry without abrupt cuts.
 */
export class ScrollController {
  private readonly el: HTMLElement;
  private spans: ChapterSpan[] = [];
  private maxScroll = 1;

  public currentY = 0;
  public targetY = 0;
  public velocity = 0;
  public locked = false;

  private lastScrollTop = 0;
  private smoothFactor = 0.105;
  private onWheelWhileLocked?: (deltaY: number) => void;

  constructor(container: HTMLElement, onWheelWhileLocked?: (deltaY: number) => void) {
    this.el = container;
    this.onWheelWhileLocked = onWheelWhileLocked;
    this.measure();
    this.bindEvents();
  }

  public measure(): void {
    const nodes = Array.from(this.el.querySelectorAll<HTMLElement>('.scrollElement'));
    this.spans = nodes.map((node, index) => ({
      index,
      top: node.offsetTop,
      height: Math.max(node.offsetHeight, 1),
      bottom: node.offsetTop + Math.max(node.offsetHeight, 1),
    }));
    this.maxScroll = Math.max(this.el.scrollHeight - this.el.clientHeight, 1);
  }

  private bindEvents(): void {
    this.el.addEventListener(
      'scroll',
      () => {
        if (this.locked) {
          this.el.scrollTop = this.lastScrollTop;
          return;
        }
        this.targetY = Math.max(0, Math.min(this.el.scrollTop, this.maxScroll));
        this.lastScrollTop = this.targetY;
      },
      { passive: true }
    );

    window.addEventListener(
      'wheel',
      (e) => {
        if (this.locked && this.onWheelWhileLocked && Math.abs(e.deltaY) > 12) {
          this.onWheelWhileLocked(e.deltaY);
        }
      },
      { passive: true }
    );
  }

  public setLocked(locked: boolean): void {
    this.locked = locked;
    this.el.style.overflowY = locked ? 'hidden' : 'scroll';
  }

  public scrollToChapter(chapterIndex: number, localProgress = 0.08): void {
    const span = this.spans[Math.max(0, Math.min(chapterIndex, this.spans.length - 1))];
    if (!span) return;
    // For Chapter 5 Finale, allow scrolling right to the settled ending frame
    const dest =
      chapterIndex === this.spans.length - 1 && localProgress >= 0.7
        ? this.maxScroll
        : Math.min(span.top + span.height * localProgress, this.maxScroll);
    this.el.scrollTo({ top: Math.max(0, dest), behavior: 'smooth' });
  }

  public scrollToTop(): void {
    this.el.scrollTo({ top: 0, behavior: 'smooth' });
  }

  public update(dt: number): ScrollState {
    if (this.spans.length < 6) this.measure();

    const lerp = 1 - Math.pow(1 - this.smoothFactor, dt * 60);
    const prevY = this.currentY;
    this.currentY += (this.targetY - this.currentY) * lerp;
    this.currentY = Math.max(0, Math.min(this.currentY, this.maxScroll));

    const rawVel = (this.currentY - prevY) / Math.max(dt * 60, 0.2);
    this.velocity += (rawVel * 0.014 - this.velocity) * Math.min(1, dt * 9.0);

    // Effective chapter progress mapping across bounded [0, maxScroll]:
    // Notice the last chapter's usable scroll distance ends at maxScroll = ch5.bottom - clientHeight!
    const y = this.currentY;
    let chapterIndex = 0;
    let chapterProgress = 0;
    for (let i = 0; i < this.spans.length; i++) {
      const s = this.spans[i];
      const effectiveEnd = i === this.spans.length - 1 ? this.maxScroll : s.bottom;
      const effectiveHeight = Math.max(effectiveEnd - s.top, 1);
      if (y >= s.top && (y < effectiveEnd || i === this.spans.length - 1)) {
        chapterIndex = i;
        chapterProgress = Math.max(0, Math.min(1, (y - s.top) / effectiveHeight));
        break;
      }
    }

    // Wide, silky spatial overlap transition bands across EVERY boundary (0->1, 1->2, 2->3, 3->4, 4->5)
    // Chapter 2 (Research) is tall so 0.09 gives ~90vh of smooth spatial handoff; shorter chapters use 0.28-0.34.
    const bandByChapter = [0.28, 0.34, 0.09, 0.28, 0.30, 0.0];
    const band = bandByChapter[chapterIndex] ?? 0;

    let active = false;
    let fromIndex = chapterIndex;
    let toIndex = chapterIndex;
    let fromProgress = chapterProgress;
    let toProgress = chapterProgress;
    let mix = 0;

    if (chapterIndex < 5 && band > 0 && chapterProgress > 1 - band) {
      active = true;
      fromIndex = chapterIndex;
      toIndex = chapterIndex + 1;
      const t = Math.max(0, Math.min(1, (chapterProgress - (1 - band)) / band));
      // Quintic smootherstep (C2 continuous acceleration = zero sudden inflection!)
      mix = t * t * t * (t * (t * 6 - 15) + 10);
      fromProgress = chapterProgress;
      // C1 velocity-matched continuous pre-roll: arrives at EXACTLY 0.0000 when y reaches nextSpan.top!
      // Eliminates any backward snap when crossing chapter boundaries (especially into Ch3 3D orbit).
      const currSpan = this.spans[chapterIndex];
      const nextSpan = this.spans[chapterIndex + 1];
      const nextEffEnd =
        chapterIndex + 1 === this.spans.length - 1 ? this.maxScroll : nextSpan.bottom;
      const nextEffH = Math.max(nextEffEnd - nextSpan.top, 1);
      const bandPx = currSpan.height * band;
      const preRoll = Math.min(0.22, bandPx / nextEffH);
      toProgress = (t - 1.0) * preRoll;
    }

    return {
      currentY: this.currentY,
      targetY: this.targetY,
      velocity: this.velocity,
      chapterIndex: Math.min(chapterIndex, CHAPTERS.length - 1),
      chapterProgress,
      globalProgress: y / Math.max(this.maxScroll, 1),
      transition: {
        active,
        fromIndex,
        toIndex,
        fromProgress,
        toProgress,
        mix,
      },
    };
  }
}
