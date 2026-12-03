import { soundEngine } from '../audio/soundEngine';

export interface SpreadLifecycle {
  onEnter?: () => void;
  onSettled?: () => void;
  onLeave?: () => void;
  canWheelTurn?: () => boolean;
}

export interface MonographDeckOptions {
  stageEl: HTMLElement;
  spreadEls: HTMLElement[];
  navBtns: HTMLButtonElement[];
  spineDots: HTMLElement[];
  prevCurlBtn: HTMLButtonElement;
  nextCurlBtn: HTMLButtonElement;
  nextCurlLabel: HTMLElement;
  prevCurlLabel: HTMLElement;
  pageCounterEl: HTMLElement;
  wheelGaugeEl: HTMLElement;
  spreadTitles: string[];
  lifecycles: SpreadLifecycle[];
  onVisitedChange?: (visited: ReadonlySet<number>) => void;
}

/**
 * Full-Viewport 3D Spatial Monograph Deck Controller.
 * Replaces dull linear vertical scrolling with spine-hinged 3D physical folio turns,
 * corner dog-ear peel navigation, wheel-resistance turnover, and keyboard ← / → flipping.
 */
export class MonographDeckController {
  private opts: MonographDeckOptions;
  private current = 0;
  private isTurning = false;
  private visited = new Set<number>([0]);
  private wheelAccum = 0;
  private wheelDecayTimer = 0;
  private turnTimer = 0;
  private lastTurnEnd = 0;
  private reduceMotion: boolean;

  private touchStartX = 0;
  private touchStartY = 0;

  constructor(opts: MonographDeckOptions) {
    this.opts = opts;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.syncStaticState(0);
    this.bindEvents();
    this.opts.lifecycles[0]?.onEnter?.();
    this.opts.onVisitedChange?.(this.visited);
  }

  public getCurrentIndex(): number {
    return this.current;
  }

  public getVisitedCount(): number {
    return this.visited.size;
  }

  public goTo(targetIdx: number, playAudio = true): void {
    const total = this.opts.spreadEls.length;
    if (targetIdx < 0 || targetIdx >= total) return;
    if (targetIdx === this.current || this.isTurning) return;

    const fromIdx = this.current;
    const forward = targetIdx > fromIdx;
    const fromEl = this.opts.spreadEls[fromIdx];
    const toEl = this.opts.spreadEls[targetIdx];

    this.opts.lifecycles[fromIdx]?.onLeave?.();
    this.current = targetIdx;
    this.visited.add(targetIdx);
    this.wheelAccum = 0;
    this.updateWheelGauge(0);

    if (playAudio) {
      soundEngine.playPageTurn(forward);
    }

    if (this.reduceMotion) {
      this.syncStaticState(targetIdx);
      this.opts.lifecycles[targetIdx]?.onEnter?.();
      this.opts.onVisitedChange?.(this.visited);
      return;
    }

    this.isTurning = true;
    window.clearTimeout(this.turnTimer);

    // Prepare layered 3D sheets for physical spine-hinged turn
    this.opts.spreadEls.forEach((el, idx) => {
      el.classList.remove(
        'is-current',
        'is-turned',
        'is-upcoming',
        'is-underneath',
        'is-turning-out',
        'is-turning-in'
      );
      if (idx === fromIdx || idx === targetIdx) return;
      el.classList.add(idx < targetIdx ? 'is-turned' : 'is-upcoming');
    });

    if (forward) {
      // Underlying destination sheet sits crisply flat beneath turning top leaf
      toEl.classList.add('is-underneath');
      fromEl.classList.add('is-current');
      // Force layout flush before triggering 3D spine rotation
      void fromEl.offsetWidth;
      fromEl.classList.add('is-turning-out');
    } else {
      // Returning sheet sweeps back from left spine (-106deg -> 0deg) over current sheet
      fromEl.classList.add('is-underneath');
      toEl.classList.add('is-turned', 'is-turning-in');
      void toEl.offsetWidth;
      toEl.classList.remove('is-turned');
      toEl.classList.add('is-current');
    }

    this.syncChromeUI();
    this.opts.onVisitedChange?.(this.visited);

    // Mount destination lifecycle early so canvases/WebGL are ready as the sheet reveals
    this.opts.lifecycles[targetIdx]?.onEnter?.();

    this.turnTimer = window.setTimeout(() => {
      this.isTurning = false;
      this.lastTurnEnd = performance.now();
      this.syncStaticState(this.current);
      this.opts.lifecycles[this.current]?.onSettled?.();
    }, 760);
  }

  public next(): void {
    if (this.current < this.opts.spreadEls.length - 1) {
      this.goTo(this.current + 1, true);
    }
  }

  public prev(): void {
    if (this.current > 0) {
      this.goTo(this.current - 1, true);
    }
  }

  private syncStaticState(activeIdx: number): void {
    this.opts.spreadEls.forEach((el, idx) => {
      el.classList.remove(
        'is-current',
        'is-turned',
        'is-upcoming',
        'is-underneath',
        'is-turning-out',
        'is-turning-in'
      );
      if (idx < activeIdx) {
        el.classList.add('is-turned');
      } else if (idx === activeIdx) {
        el.classList.add('is-current');
      } else {
        el.classList.add('is-upcoming');
      }
    });
    this.syncChromeUI();
  }

  private syncChromeUI(): void {
    const idx = this.current;
    const total = this.opts.spreadEls.length;

    this.opts.navBtns.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === idx);
      btn.classList.toggle('is-visited', this.visited.has(i));
      btn.setAttribute('aria-current', i === idx ? 'page' : 'false');
    });

    this.opts.spineDots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === idx);
      dot.classList.toggle('is-visited', this.visited.has(i));
    });

    this.opts.pageCounterEl.textContent = `0${idx} / 0${total - 1}`;

    const hasPrev = idx > 0;
    const hasNext = idx < total - 1;
    this.opts.prevCurlBtn.classList.toggle('is-hidden', !hasPrev);
    this.opts.nextCurlBtn.classList.toggle('is-hidden', !hasNext);

    if (hasPrev) {
      this.opts.prevCurlLabel.textContent = `↖ 0${idx - 1} ${this.opts.spreadTitles[idx - 1] || ''}`;
    }
    if (hasNext) {
      this.opts.nextCurlLabel.textContent = `0${idx + 1} ${this.opts.spreadTitles[idx + 1] || ''} ↘`;
    }
  }

  private updateWheelGauge(ratio: number): void {
    const clamped = Math.max(-1, Math.min(1, ratio));
    this.opts.wheelGaugeEl.style.transform = `scaleX(${Math.abs(clamped).toFixed(3)})`;
    this.opts.wheelGaugeEl.style.opacity = Math.abs(clamped) > 0.04 ? '1' : '0';
  }

  private bindEvents(): void {
    this.opts.navBtns.forEach((btn, i) => {
      btn.addEventListener('click', () => this.goTo(i, true));
    });

    this.opts.prevCurlBtn.addEventListener('click', () => this.prev());
    this.opts.nextCurlBtn.addEventListener('click', () => this.next());

    // Keyboard ← / → / PageUp / PageDown
    window.addEventListener('keydown', (e) => {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'textarea' || activeTag === 'input' || activeTag === 'select') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        this.next();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        this.prev();
      }
    });

    // Edge-aware Wheel Resistance Folio Turning
    this.opts.stageEl.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        if (this.isTurning || performance.now() - this.lastTurnEnd < 420) return;

        const lc = this.opts.lifecycles[this.current];
        if (lc?.canWheelTurn && !lc.canWheelTurn()) return;

        // If user is wheeling inside a scrollable inner container that still has scroll room, let it scroll naturally
        const target = e.target as HTMLElement | null;
        const scrollArea = target?.closest<HTMLElement>('.spread-scroll-surface, .archive-index-col, .craft-controls-panel');
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 ? e.deltaX : e.deltaY;

        if (scrollArea && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
          const maxScroll = scrollArea.scrollHeight - scrollArea.clientHeight;
          if (maxScroll > 6) {
            const atTop = scrollArea.scrollTop <= 2;
            const atBottom = scrollArea.scrollTop >= maxScroll - 2;
            if ((delta > 0 && !atBottom) || (delta < 0 && !atTop)) {
              this.wheelAccum = 0;
              this.updateWheelGauge(0);
              return;
            }
          }
        }

        // Prevent going past book boundaries
        if ((delta > 0 && this.current >= this.opts.spreadEls.length - 1) || (delta < 0 && this.current <= 0)) {
          this.wheelAccum = 0;
          this.updateWheelGauge(0);
          return;
        }

        const threshold = 175;
        this.wheelAccum += Math.max(-70, Math.min(70, delta));
        this.updateWheelGauge(this.wheelAccum / threshold);

        window.clearTimeout(this.wheelDecayTimer);
        this.wheelDecayTimer = window.setTimeout(() => {
          this.wheelAccum = 0;
          this.updateWheelGauge(0);
        }, 260);

        if (this.wheelAccum >= threshold) {
          this.wheelAccum = 0;
          this.next();
        } else if (this.wheelAccum <= -threshold) {
          this.wheelAccum = 0;
          this.prev();
        }
      },
      { passive: true }
    );

    // Touch horizontal swipe to flip spreads
    this.opts.stageEl.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) return;
        this.touchStartX = e.touches[0].clientX;
        this.touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    this.opts.stageEl.addEventListener(
      'touchend',
      (e) => {
        if (e.changedTouches.length !== 1) return;
        const lc = this.opts.lifecycles[this.current];
        if (lc?.canWheelTurn && !lc.canWheelTurn()) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('canvas.case-live-canvas, input[type="range"]')) return;

        const dx = e.changedTouches[0].clientX - this.touchStartX;
        const dy = e.changedTouches[0].clientY - this.touchStartY;
        if (Math.abs(dx) > 72 && Math.abs(dx) > Math.abs(dy) * 1.45) {
          if (dx < 0) this.next();
          else this.prev();
        }
      },
      { passive: true }
    );
  }
}
