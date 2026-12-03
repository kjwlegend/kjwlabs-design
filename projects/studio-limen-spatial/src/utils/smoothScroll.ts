import { clamp, prefersReducedMotion } from './dom';

const SCROLL_KEYS = new Set([
  'Space',
  ' ',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'ArrowUp',
  'ArrowDown',
]);

/**
 * Architectural stone-damped inertial scroll engine.
 * Synchronizes directly with the unified WebGL2 requestAnimationFrame loop so
 * DOM bounding boxes (`getBoundingClientRect`), sticky navs, and WebGL quads stay
 * locked to the exact subpixel on every single frame — without fighting native
 * asynchronous `scroll` events, scrollbar drags, or keyboard navigation.
 */
export class ArchitecturalSmoothScroll {
  private targetY = 0;
  private currentY = 0;
  private prevAppliedY = 0;
  private lastAppliedY = 0;
  private lastAppliedAt = 0;
  private isAnimating = false;
  private velocityNorm = 0;
  private enabled = true;

  // Stone-weighted damping: smooth architectural glide without feeling sluggish
  private readonly damping = 9.4;
  private readonly wheelMultiplier = 1.0;

  private wheelListener: (e: WheelEvent) => void;
  private scrollListener: () => void;
  private resizeListener: () => void;
  private keydownListener: (e: KeyboardEvent) => void;
  private pointerDownListener: (e: PointerEvent) => void;
  private touchStartListener: () => void;

  constructor() {
    const startY = window.scrollY;
    this.targetY = startY;
    this.currentY = startY;
    this.prevAppliedY = startY;
    this.lastAppliedY = startY;

    this.wheelListener = (e: WheelEvent) => this.handleWheel(e);
    this.scrollListener = () => this.handleNativeScroll();
    this.resizeListener = () => this.clampBounds();
    this.keydownListener = (e: KeyboardEvent) => this.handleKeydown(e);
    this.pointerDownListener = (e: PointerEvent) => this.handlePointerDown(e);
    this.touchStartListener = () => this.yieldToNativeScroll();

    window.addEventListener('wheel', this.wheelListener, { passive: false });
    window.addEventListener('scroll', this.scrollListener, { passive: true });
    window.addEventListener('resize', this.resizeListener, { passive: true });
    window.addEventListener('keydown', this.keydownListener, { passive: true });
    window.addEventListener('pointerdown', this.pointerDownListener, { passive: true });
    window.addEventListener('touchstart', this.touchStartListener, { passive: true });
  }

  private getMaxScroll(): number {
    const docEl = document.documentElement;
    const body = document.body;
    const scrollH = Math.max(docEl.scrollHeight, body ? body.scrollHeight : 0);
    return Math.max(0, scrollH - window.innerHeight);
  }

  private clampBounds(): void {
    const max = this.getMaxScroll();
    this.targetY = clamp(this.targetY, 0, max);
    this.currentY = clamp(this.currentY, 0, max);
  }

  private yieldToNativeScroll(): void {
    this.isAnimating = false;
    const actual = window.scrollY;
    this.targetY = actual;
    this.currentY = actual;
    this.prevAppliedY = actual;
    this.lastAppliedY = actual;
  }

  private handleKeydown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (SCROLL_KEYS.has(e.key) || SCROLL_KEYS.has(e.code)) {
      this.yieldToNativeScroll();
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    // If user clicks on the native vertical scrollbar track/thumb, yield immediately
    if (e.clientX >= document.documentElement.clientWidth - 2) {
      this.yieldToNativeScroll();
    }
  }

  private canSubcontainerConsumeDelta(target: EventTarget | null, deltaY: number): boolean {
    if (Math.abs(deltaY) < 0.1) return false;
    let el = target as HTMLElement | null;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
        const scrollable = el.scrollHeight > el.clientHeight + 2;
        if (scrollable) {
          const canUp = deltaY < 0 && el.scrollTop > 0;
          const canDown = deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
          if (canUp || canDown) return true;
        }
      } else {
        const style = window.getComputedStyle(el);
        const oy = style.overflowY;
        if (
          (oy === 'auto' || oy === 'scroll') &&
          el.scrollHeight > el.clientHeight + 4
        ) {
          const canUp = deltaY < 0 && el.scrollTop > 0;
          const canDown = deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
          if (canUp || canDown) return true;
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.enabled || prefersReducedMotion()) return;
    if (e.ctrlKey || e.metaKey) return;

    // Normalize line/page wheel modes into CSS pixels
    let deltaY = e.deltaY;
    if (e.deltaMode === 1) deltaY *= 34;
    else if (e.deltaMode === 2) deltaY *= window.innerHeight * 0.85;

    // Preserve natural horizontal trackpad gestures when strictly horizontal
    if (Math.abs(e.deltaX) > Math.abs(deltaY) * 1.4 && Math.abs(deltaY) < 2) {
      return;
    }

    if (this.canSubcontainerConsumeDelta(e.target, deltaY)) {
      return;
    }

    const max = this.getMaxScroll();
    if (max <= 0) return;

    e.preventDefault();

    // When starting from idle, anchor directly to actual live browser scrollY
    if (!this.isAnimating) {
      const liveY = window.scrollY;
      this.currentY = liveY;
      this.targetY = liveY;
      this.prevAppliedY = liveY;
      this.lastAppliedY = liveY;
    }

    this.targetY = clamp(this.targetY + deltaY * this.wheelMultiplier, 0, max);
    this.isAnimating = true;
  }

  private handleNativeScroll(): void {
    const actual = window.scrollY;
    const now = performance.now();

    // Ignore asynchronous browser `scroll` events echoed by our own `window.scrollTo`
    const lo = Math.min(this.prevAppliedY, this.lastAppliedY) - 4;
    const hi = Math.max(this.prevAppliedY, this.lastAppliedY) + 4;
    const withinOurRange = actual >= lo && actual <= hi;

    if (this.isAnimating && withinOurRange) {
      return;
    }
    if (now - this.lastAppliedAt < 120 && Math.abs(actual - this.lastAppliedY) <= 4) {
      return;
    }

    // Genuine external scroll (scrollbar drag, keyboard nav, anchor jump, touch)
    this.isAnimating = false;
    this.targetY = actual;
    this.currentY = actual;
    this.prevAppliedY = actual;
    this.lastAppliedY = actual;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.isAnimating = false;
      this.velocityNorm = 0;
    }
  }

  public jumpToImmediate(y: number): void {
    const max = this.getMaxScroll();
    const clamped = clamp(y, 0, max);
    this.isAnimating = false;
    this.targetY = clamped;
    this.currentY = clamped;
    this.prevAppliedY = clamped;
    this.lastAppliedY = clamped;
    this.lastAppliedAt = performance.now();
    this.velocityNorm = 0;
    window.scrollTo({ top: clamped, behavior: 'auto' });
  }

  public scrollToTarget(y: number): void {
    const max = this.getMaxScroll();
    const clamped = clamp(y, 0, max);
    if (prefersReducedMotion() || !this.enabled) {
      this.jumpToImmediate(clamped);
      return;
    }
    if (!this.isAnimating) {
      const liveY = window.scrollY;
      this.currentY = liveY;
      this.prevAppliedY = liveY;
      this.lastAppliedY = liveY;
    }
    this.targetY = clamped;
    this.isAnimating = true;
  }

  public scrollToElement(el: HTMLElement, topOffsetPx = 76, immediate = false): void {
    const rect = el.getBoundingClientRect();
    const absY = window.scrollY + rect.top - topOffsetPx;
    if (immediate) {
      this.jumpToImmediate(absY);
    } else {
      this.scrollToTarget(absY);
    }
  }

  /**
   * Advances smooth scroll physics inside the master rAF tick BEFORE WebGL reads DOM rects.
   */
  public step(dtMs: number): void {
    if (!this.enabled || prefersReducedMotion()) {
      const liveY = window.scrollY;
      this.currentY = liveY;
      this.targetY = liveY;
      this.isAnimating = false;
      this.velocityNorm *= 0.8;
      return;
    }

    const dtSec = Math.min(0.05, Math.max(0.001, dtMs / 1000));
    const max = this.getMaxScroll();
    this.targetY = clamp(this.targetY, 0, max);

    if (!this.isAnimating) {
      this.velocityNorm += (0 - this.velocityNorm) * 0.2;
      if (Math.abs(this.velocityNorm) < 0.001) {
        this.velocityNorm = 0;
      }
      return;
    }

    const diff = this.targetY - this.currentY;
    if (Math.abs(diff) > 0.35) {
      const alpha = 1 - Math.exp(-this.damping * dtSec);
      const prev = this.currentY;
      this.currentY = clamp(this.currentY + diff * alpha, 0, max);

      const instantVel = (this.currentY - prev) / dtSec;
      const targetNorm = clamp(instantVel / 2200, -1, 1);
      this.velocityNorm += (targetNorm - this.velocityNorm) * 0.22;

      this.prevAppliedY = this.lastAppliedY;
      this.lastAppliedY = this.currentY;
      this.lastAppliedAt = performance.now();
      window.scrollTo({ top: this.currentY, behavior: 'auto' });
    } else {
      this.prevAppliedY = this.lastAppliedY;
      this.currentY = this.targetY;
      this.lastAppliedY = this.currentY;
      this.lastAppliedAt = performance.now();
      this.isAnimating = false;
      window.scrollTo({ top: this.currentY, behavior: 'auto' });

      this.velocityNorm += (0 - this.velocityNorm) * 0.2;
      if (Math.abs(this.velocityNorm) < 0.001) {
        this.velocityNorm = 0;
      }
    }
  }

  public getVelocityNorm(): number {
    return this.velocityNorm;
  }

  public getScrollY(): number {
    return this.isAnimating ? this.currentY : window.scrollY;
  }

  public dispose(): void {
    window.removeEventListener('wheel', this.wheelListener);
    window.removeEventListener('scroll', this.scrollListener);
    window.removeEventListener('resize', this.resizeListener);
    window.removeEventListener('keydown', this.keydownListener);
    window.removeEventListener('pointerdown', this.pointerDownListener);
    window.removeEventListener('touchstart', this.touchStartListener);
  }
}
