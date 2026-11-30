import { appState, isXRayOn } from './state';

/**
 * GOOGLE NEON — Interaction & Kinematics Layer
 * - Custom Precision Optical Reticle Cursor + X-Ray Blueprint Aperture Ring
 * - Spring-Physics Magnetic Buttons
 * - 3D Specular Glass Card Tilt & Cursor-Tracked Rim Lighting
 * - Kinetic Glyph Decode / Scramble Reveal on Intersection
 * - Velocity-Coupled Chromatic Marquee & Scroll Telemetry
 */

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789∑∆ΩΦΨΛ//·';

export function initMagneticElements(onHoverTick?: () => void): void {
  const magnetics = document.querySelectorAll<HTMLElement>('[data-magnetic]');
  magnetics.forEach((el) => {
    const strength = parseFloat(el.dataset.magnetic || '0.28');
    el.addEventListener('pointerenter', () => {
      onHoverTick?.();
      document.body.classList.add('cursor-hover');
    });
    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width * 0.5);
      const dy = e.clientY - (rect.top + rect.height * 0.5);
      el.style.transform = `translate3d(${dx * strength}px, ${dy * strength}px, 0)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = 'translate3d(0, 0, 0)';
      document.body.classList.remove('cursor-hover');
    });
  });
}

export function initSpecularCards(): void {
  const cards = document.querySelectorAll<HTMLElement>('.bento-card, .glass-stage');
  cards.forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const nx = x / Math.max(1, rect.width) - 0.5;
      const ny = y / Math.max(1, rect.height) - 0.5;
      card.style.setProperty('--mx', `${x}px`);
      card.style.setProperty('--my', `${y}px`);
      if (card.classList.contains('bento-card')) {
        card.style.transform = `perspective(1100px) rotateX(${(-ny * 4.5).toFixed(2)}deg) rotateY(${(nx * 4.5).toFixed(2)}deg) translateZ(0)`;
      }
    });
    card.addEventListener('pointerleave', () => {
      if (card.classList.contains('bento-card')) {
        card.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0)';
      }
    });
  });
}

export function scrambleText(el: HTMLElement, durationMs = 680): void {
  const original = el.dataset.text || el.textContent || '';
  el.dataset.text = original;
  const start = performance.now();
  const len = original.length;

  const tick = (now: number) => {
    const progress = Math.min(1, (now - start) / durationMs);
    const revealed = Math.floor(progress * len);
    let out = '';
    for (let i = 0; i < len; i++) {
      const ch = original[i];
      if (ch === ' ' || ch === '\n' || i < revealed) {
        out += ch;
      } else {
        out += SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
      }
    }
    el.textContent = out;
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      el.textContent = original;
    }
  };
  requestAnimationFrame(tick);
}

export function initScrollReveals(): void {
  const revealEls = document.querySelectorAll<HTMLElement>('[data-reveal]');
  const scrambleEls = document.querySelectorAll<HTMLElement>('[data-scramble]');

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target as HTMLElement;
          el.classList.add('is-visible');
          if (el.hasAttribute('data-scramble') && !el.dataset.scrambled) {
            el.dataset.scrambled = '1';
            scrambleText(el, 720);
          }
          io.unobserve(el);
        }
      });
    },
    { threshold: 0.14 }
  );

  revealEls.forEach((el) => io.observe(el));
  scrambleEls.forEach((el) => io.observe(el));
}

export class OpticalCursorController {
  private dot: HTMLElement | null;
  private ring: HTMLElement | null;
  private xrayHud: HTMLElement | null;
  private coordsEl: HTMLElement | null;

  private ringX = window.innerWidth * 0.5;
  private ringY = window.innerHeight * 0.5;
  private initialized = false;

  constructor() {
    this.dot = document.getElementById('cursor-dot');
    this.ring = document.getElementById('cursor-ring');
    this.xrayHud = document.getElementById('xray-lens-hud');
    this.coordsEl = document.getElementById('xray-coords');

    window.addEventListener('pointermove', (e) => {
      const prevX = appState.pointer.x;
      const prevY = appState.pointer.y;
      appState.pointer.x = e.clientX;
      appState.pointer.y = e.clientY;
      appState.pointer.vx = e.clientX - prevX;
      appState.pointer.vy = e.clientY - prevY;
      appState.pointer.nx = e.clientX / Math.max(1, window.innerWidth);
      appState.pointer.ny = e.clientY / Math.max(1, window.innerHeight);

      if (!this.initialized) {
        this.ringX = e.clientX;
        this.ringY = e.clientY;
        this.initialized = true;
        document.body.classList.add('cursor-ready');
      }

      if (this.dot) {
        this.dot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }
      if (this.xrayHud) {
        this.xrayHud.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }
    });

    // Attach cursor hover feedback to interactive controls
    document.addEventListener('pointerover', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, input, [role="button"], .interactive-canvas')) {
        document.body.classList.add('cursor-hover');
      }
    });
    document.addEventListener('pointerout', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, input, [role="button"], .interactive-canvas')) {
        document.body.classList.remove('cursor-hover');
      }
    });
  }

  public update(dt: number): void {
    const k = Math.min(1, dt * 14);
    this.ringX += (appState.pointer.x - this.ringX) * k;
    this.ringY += (appState.pointer.y - this.ringY) * k;

    if (this.ring) {
      const scale = appState.isPointerDown ? 0.72 : 1.0;
      this.ring.style.transform = `translate3d(${this.ringX}px, ${this.ringY}px, 0) scale(${scale})`;
    }

    if (this.xrayHud) {
      const active = isXRayOn();
      this.xrayHud.classList.toggle('active', active);
      if (active && this.coordsEl) {
        this.coordsEl.textContent = `SDF//RAY · X:${Math.round(appState.pointer.x)} Y:${Math.round(appState.pointer.y)} · ${Math.round(appState.fps)}FPS`;
      }
    }
  }
}

export class MarqueeVelocityController {
  private track: HTMLElement | null;
  private offset = 0;

  constructor() {
    this.track = document.getElementById('velocity-marquee-track');
  }

  public update(dt: number): void {
    if (!this.track) return;
    const speed = 52 + Math.abs(appState.scroll.smoothVelocity) * 420;
    const dir = appState.scroll.smoothVelocity < -0.02 ? -1 : 1;
    this.offset = (this.offset + speed * dir * dt * appState.timeScale) % 1600;
    const skew = Math.max(-14, Math.min(14, appState.scroll.smoothVelocity * 18));
    this.track.style.transform = `translate3d(${-Math.abs(this.offset)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
  }
}
