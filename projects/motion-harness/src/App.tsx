import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Globe, Pause, Play, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { COPY, Lang } from './i18n';
import { Header } from './components/Header';
import { FlowCurvesBg } from './components/FlowCurvesBg';
import { InstallCard } from './components/InstallCard';
import { ProductTour } from './components/ProductTour';
import { CommunityModal } from './components/CommunityModal';
import { GuideModal } from './components/GuideModal';
import { OpeningGate } from './opening/OpeningGate';
import { mountOpeningStage, OpeningStageController } from './opening/OpeningStage';
import { AnimatedWordmark } from './opening/AnimatedWordmark';
import { AudioConductor } from './opening/AudioConductor';
import { clamp, ease, invLerp, lerp, TIMELINE } from './opening/timeline';

const CHAPTER_COUNT = 7;
const OPENING_RUNWAY_VH = 1200;
const TRANSITION_DUR = 1.4;
const SCRAMBLE_POOL = {
  'zh-CN': '帧驭动态导演万千由你镜头图层时间曲线关键',
  en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
};

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const lerpBox = (a: BoxRect, b: BoxRect, t: number): BoxRect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
});

export const App: React.FC = () => {
  const searchParams = useRef(new URLSearchParams(window.location.search)).current;
  const debugT = searchParams.has('t') ? parseFloat(searchParams.get('t')!) : null;
  const debugTr = searchParams.has('tr') ? parseFloat(searchParams.get('tr')!) : null;
  const startDirectlyOnSite = searchParams.has('site');

  const [lang, setLang] = useState<Lang>('zh-CN');
  const [phase, setPhase] = useState<'opening' | 'transition' | 'site'>(() =>
    startDirectlyOnSite ? 'site' : 'opening'
  );
  const [gateOpen, setGateOpen] = useState<boolean>(
    () => !startDirectlyOnSite && debugT === null && debugTr === null
  );
  const [autoplay, setAutoplay] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [installTab, setInstallTab] = useState<'agent' | 'npm'>('agent');
  const [sloganOn, setSloganOn] = useState<boolean>(startDirectlyOnSite);

  const [showTourNav, setShowTourNav] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [wordmarkProg, setWordmarkProg] = useState(0);
  const [atEndStage, setAtEndStage] = useState(false);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const gateOpenRef = useRef(gateOpen);
  gateOpenRef.current = gateOpen;
  const gateIdleRef = useRef(gateOpen);
  const autoplayRef = useRef(autoplay);
  autoplayRef.current = autoplay;

  const scrollRunwayRef = useRef<HTMLElement | null>(null);
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const hudHostRef = useRef<HTMLDivElement | null>(null);
  const monitorWinRef = useRef<HTMLDivElement | null>(null);
  const wordmarkWrapRef = useRef<HTMLDivElement | null>(null);
  const endThreadsRef = useRef<HTMLDivElement | null>(null);
  const endPanelRef = useRef<HTMLDivElement | null>(null);
  const laserLineRef = useRef<HTMLDivElement | null>(null);
  const scrollCueRef = useRef<HTMLDivElement | null>(null);
  const headerWrapRef = useRef<HTMLDivElement | null>(null);
  const heroTitleRef = useRef<HTMLHeadingElement | null>(null);
  const heroPanelHostRef = useRef<HTMLDivElement | null>(null);
  const tourSectionRef = useRef<HTMLElement | null>(null);

  const openingCtrlRef = useRef<OpeningStageController | null>(null);
  const audioRef = useRef<AudioConductor | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const transStartRef = useRef<number | null>(null);
  const transSloganFiredRef = useRef(false);
  const lastScrollMsRef = useRef(0);
  const autoScrollState = useRef({ y: 0, lastMs: performance.now(), typedAt: null as number | null });

  const geomRef = useRef({
    W: window.innerWidth,
    H: window.innerHeight,
    navH: 66,
    lockSym: { x: 0, y: 0, w: 180, h: 110 } as BoxRect,
    lockWord: { x: 0, y: 0, w: 260, h: 115 } as BoxRect,
    liftSym: { x: 0, y: 0, w: 140, h: 86 } as BoxRect,
    liftWord: { x: 0, y: 0, w: 210, h: 92 } as BoxRect,
    headSym: { x: 24, y: 20, w: 36, h: 22 } as BoxRect,
    headWord: { x: 68, y: 18, w: 74, h: 28 } as BoxRect,
    liftBottom: 260,
    panel: { x: 0, y: 310 },
    dock: { x: 0, y: 200, k: 1 },
  });

  const copy = COPY[lang];

  useEffect(() => {
    document.title = copy.pageTitle;
    document.documentElement.lang = lang;
  }, [copy.pageTitle, lang]);

  useEffect(() => {
    audioRef.current = new AudioConductor();
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  // Lock body scroll while the OpeningGate overlay is up
  useEffect(() => {
    if (gateOpen && phase === 'opening') {
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.documentElement.style.overflow = '';
      };
    }
  }, [gateOpen, phase]);

  // Measure lockup, lifted end-stage, header brand, and Hero InstallCard dock coordinates
  const measureGeometry = useCallback(() => {
    const g = geomRef.current;
    const W = window.innerWidth;
    const H = window.innerHeight;
    g.W = W;
    g.H = H;
    g.navH = 66;

    const wordW = clamp(Math.min(W * 0.25, H * 0.19 * (334 / 148)), 150, 380);
    const wordH = (148 / 334) * wordW;
    const symW = wordW * 0.74;
    const symH = (180 / 292) * symW;
    const gap = wordW * 0.07;
    const leftX = (W - symW - gap - wordW) / 2;

    g.lockSym = { x: leftX, y: H / 2 - symH / 2, w: symW, h: symH };
    g.lockWord = { x: leftX + symW + gap, y: H / 2 - wordH * 0.52, w: wordW, h: wordH };

    const panelEl = endPanelRef.current;
    const panelW = panelEl?.offsetWidth || Math.min(600, W * 0.92);
    const panelH = panelEl?.offsetHeight || 290;
    const unionX = Math.min(g.lockSym.x, g.lockWord.x);
    const unionY = Math.min(g.lockSym.y, g.lockWord.y);
    const unionW = Math.max(g.lockSym.x + g.lockSym.w, g.lockWord.x + g.lockWord.w) - unionX;
    const unionH = Math.max(g.lockSym.y + g.lockSym.h, g.lockWord.y + g.lockWord.h) - unionY;
    const gapBelow = clamp(H * 0.06, 28, 60);
    const padTop = Math.max(24, H * 0.05);
    const liftScale = clamp((H - panelH - gapBelow - 2 * padTop) / unionH, 0.42, 0.8);
    const liftTop = Math.max(padTop, (H - unionH * liftScale - gapBelow - panelH) / 2 - H * 0.02);

    const liftBox = (b: BoxRect): BoxRect => ({
      x: W / 2 + (b.x - unionX - unionW / 2) * liftScale,
      y: liftTop + (b.y - unionY) * liftScale,
      w: b.w * liftScale,
      h: b.h * liftScale,
    });
    g.liftSym = liftBox(g.lockSym);
    g.liftWord = liftBox(g.lockWord);
    g.liftBottom = liftTop + unionH * liftScale;
    g.panel = { x: (W - panelW) / 2, y: g.liftBottom + gapBelow };

    const brandBtn = headerWrapRef.current?.querySelector('.site-brand-link');
    if (brandBtn) {
      const br = brandBtn.getBoundingClientRect();
      g.headSym = { x: br.left, y: br.top + 2, w: 36, h: 22 };
      g.headWord = { x: br.left + 44, y: br.top, w: 72, h: 28 };
    }

    const heroCard = heroPanelHostRef.current?.firstElementChild as HTMLElement | null;
    const heroDock = (heroCard ?? heroPanelHostRef.current)?.getBoundingClientRect();
    if (heroDock && heroDock.width > 10) {
      g.dock = { x: heroDock.left, y: heroDock.top, k: heroDock.width / panelW };
    } else {
      g.dock = { x: W * 0.52, y: H * 0.34, k: 1 };
    }

    if (wordmarkWrapRef.current) {
      wordmarkWrapRef.current.style.width = `${g.lockWord.w}px`;
      wordmarkWrapRef.current.style.height = `${g.lockWord.h}px`;
    }
  }, []);

  useEffect(() => {
    measureGeometry();
    window.addEventListener('resize', measureGeometry);
    return () => window.removeEventListener('resize', measureGeometry);
  }, [measureGeometry, phase]);

  // Trigger character-by-character scramble-decode on Hero headline (`万千动态 / 由你导演`)
  useEffect(() => {
    const titleEl = heroTitleRef.current;
    if (!titleEl) return;
    const chars = [...titleEl.querySelectorAll<HTMLElement>('.dc')];
    if (!sloganOn) {
      chars.forEach((c) => {
        c.textContent = c.dataset.c || '';
        c.style.opacity = '0';
        delete c.dataset.state;
      });
      return;
    }

    const pool = SCRAMBLE_POOL[lang];
    const timers: number[] = [];
    chars.forEach((el, idx) => {
      const target = el.dataset.c || '';
      const baseDelay = 60 + idx * 55;
      const steps = target.trim() ? 4 : 0;
      el.style.opacity = '1';
      for (let s = 0; s <= steps; s++) {
        timers.push(
          window.setTimeout(() => {
            const done = s === steps;
            el.textContent = done ? target : pool[Math.floor(Math.random() * pool.length)];
            el.dataset.state = done ? 'set' : 'scramble';
          }, baseDelay + s * 60)
        );
      }
    });
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [sloganOn, lang, phase]);

  const enterSiteComplete = useCallback(() => {
    transStartRef.current = null;
    document.documentElement.style.overflow = '';
    setAutoplay(false);
    setSloganOn(true);
    setPhase('site');
    audioRef.current?.disable();
    setSoundOn(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const startLuminousWipe = useCallback(() => {
    if (phaseRef.current !== 'opening') return;
    setAutoplay(false);
    transStartRef.current = performance.now();
    transSloganFiredRef.current = false;
    document.documentElement.style.overflow = 'hidden';
    setPhase('transition');
    audioRef.current?.accent('enter');
  }, []);

  const handleSkipOpening = useCallback(() => {
    gateIdleRef.current = false;
    setGateOpen(false);
    enterSiteComplete();
  }, [enterSiteComplete]);

  const handleReplayOpening = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    audioRef.current?.reset();
    transStartRef.current = null;
    gateIdleRef.current = true;
    setSloganOn(false);
    setAutoplay(false);
    setGateOpen(true);
    setPhase('opening');
  }, []);

  const toggleSound = useCallback(async () => {
    if (!audioRef.current) return;
    if (soundOn) {
      audioRef.current.disable();
      setSoundOn(false);
    } else {
      const ok = await audioRef.current.enable();
      setSoundOn(ok);
    }
  }, [soundOn]);

  // Scroll runway progress (0..1) during opening phase
  const getScrollProgress = useCallback(() => {
    if (phaseRef.current !== 'opening') return 1;
    const el = scrollRunwayRef.current;
    if (!el) return 0;
    const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
    return clamp(window.scrollY / maxScroll, 0, 1);
  }, []);

  const scrollToFraction = useCallback((frac: number, instant = false) => {
    const el = scrollRunwayRef.current;
    if (!el || phaseRef.current !== 'opening') return;
    const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
    const y = clamp(frac, 0, 1) * maxScroll;
    autoScrollState.current.y = y;
    if (instant) {
      window.scrollTo(0, y);
    } else {
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  }, []);

  // Cancel autoplay when user manually scrolls with wheel / keyboard
  useEffect(() => {
    if (phase !== 'opening') return;
    const onScroll = () => {
      lastScrollMsRef.current = performance.now();
    };
    const onManualInput = (e: Event) => {
      if (e instanceof KeyboardEvent && !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) {
        return;
      }
      if (autoplayRef.current) setAutoplay(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onManualInput, { passive: true });
    window.addEventListener('keydown', onManualInput, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onManualInput);
      window.removeEventListener('keydown', onManualInput);
    };
  }, [phase]);

  // Mount & drive the 3D OpeningStage + Luminous Scanline Transition
  useEffect(() => {
    if (phase === 'site') return;
    const stageEl = stageHostRef.current;
    const hudEl = hudHostRef.current;
    if (!stageEl || !hudEl) return;

    let gateFramesReady = 0;
    let gatePausedOnce = false;

    const getTransSec = () => {
      if (debugTr !== null) return debugTr;
      return transStartRef.current === null ? 0 : (performance.now() - transStartRef.current) / 1000;
    };

    const laserY = (tr: number) => {
      const g = geomRef.current;
      return lerp(g.H, g.navH, ease.inOut3(invLerp(tr, 0, 1.1)));
    };

    const dockFrac = (tr: number) => {
      const g = geomRef.current;
      const startY = g.liftBottom + 16;
      return clamp((startY - laserY(tr)) / Math.max(1, startY - g.navH));
    };

    const logoAt = (pageT: number) => {
      const g = geomRef.current;
      const curPhase = phaseRef.current;
      let box: BoxRect;
      let k: number;
      if (curPhase === 'opening') {
        if (pageT < TIMELINE.arc[0]) {
          box = g.lockSym;
          k = invLerp(pageT, ...TIMELINE.logoShift);
        } else {
          box = lerpBox(g.lockSym, g.liftSym, ease.inOut3(invLerp(pageT, ...TIMELINE.arc)));
          k = 1;
        }
      } else {
        box = lerpBox(g.liftSym, g.headSym, dockFrac(getTransSec()));
        k = 1;
      }
      return {
        rect: box,
        ks: 1 - Math.pow(1 - k, 3),
        kp: 1 - Math.pow(1 - ease.smooth(k), 2.2),
      };
    };

    const ctrl = mountOpeningStage(stageEl, {
      hudHost: hudEl,
      locale: lang,
      debugT: debugTr !== null ? TIMELINE.end : debugT,
      getProgress: getScrollProgress,
      scrollToFraction: (f) => {
        setAutoplay(false);
        scrollToFraction(f, false);
      },
      logoAt,
      onFrame: (snap) => {
        if (
          gateIdleRef.current &&
          phaseRef.current === 'opening' &&
          snap.ready &&
          !gatePausedOnce &&
          ++gateFramesReady > 4
        ) {
          gatePausedOnce = true;
          ctrl.setPaused(true);
        }
        const g = geomRef.current;
        const t = snap.pageT;
        const now = performance.now();
        const curPhase = phaseRef.current;

        if (curPhase === 'opening') {
          audioRef.current?.update(t, Math.floor(snap.textSound.typed), snap.textSound.settled);
        }

        const tr = curPhase === 'transition' ? getTransSec() : -1;
        if (curPhase === 'transition' && tr >= TRANSITION_DUR && debugTr === null) {
          enterSiteComplete();
          return;
        }
        if (curPhase === 'transition' && tr >= 0.5 && !transSloganFiredRef.current) {
          transSloganFiredRef.current = true;
          setSloganOn(true);
        }

        const fadeOut = curPhase === 'transition' ? invLerp(tr, 1.1, TRANSITION_DUR) : 0;

        // 1. Wordmark positioning & progressive reveal
        if (wordmarkWrapRef.current) {
          const wBox =
            curPhase === 'opening'
              ? t < TIMELINE.arc[0]
                ? g.lockWord
                : lerpBox(g.lockWord, g.liftWord, ease.inOut3(invLerp(t, ...TIMELINE.arc)))
              : lerpBox(g.liftWord, g.headWord, dockFrac(tr));
          const vis = curPhase === 'opening' ? t >= TIMELINE.wordmark[0] : fadeOut < 1;
          wordmarkWrapRef.current.style.visibility = vis ? 'visible' : 'hidden';
          wordmarkWrapRef.current.style.opacity = String(1 - fadeOut);
          wordmarkWrapRef.current.style.transform = `translate3d(${wBox.x.toFixed(1)}px,${wBox.y.toFixed(1)}px,0) scale(${(wBox.w / Math.max(1, g.lockWord.w)).toFixed(4)})`;
          const wp = ease.smooth(invLerp(curPhase === 'opening' ? t : TIMELINE.end, ...TIMELINE.wordmark));
          setWordmarkProg((prev) => (Math.abs(prev - wp) > 0.015 ? wp : prev));
        }

        // 2. Horizontal luminous scanline wipe & clip-path curtain!
        const ly = curPhase === 'transition' ? laserY(tr) : g.H + 4;
        if (laserLineRef.current) {
          laserLineRef.current.style.transform = `translate3d(0,${ly.toFixed(1)}px,0)`;
          laserLineRef.current.style.visibility = curPhase === 'transition' && fadeOut < 1 ? 'visible' : 'hidden';
          laserLineRef.current.style.opacity = String(1 - fadeOut);
        }
        const clipVal = curPhase === 'transition' ? `inset(0 0 ${Math.max(0, g.H - ly).toFixed(1)}px 0)` : 'none';
        if (monitorWinRef.current) {
          monitorWinRef.current.style.clipPath = clipVal;
          monitorWinRef.current.style.opacity = String(1 - fadeOut);
        }

        // 3. Dark End-Stage Bezier Threads & Floating InstallCard Dock!
        const termVis = curPhase === 'opening' ? invLerp(t, ...TIMELINE.term) : 1;
        const inEnd = t >= TIMELINE.arc[0];
        setAtEndStage((prev) => (prev !== inEnd ? inEnd : prev));
        if (endThreadsRef.current) {
          endThreadsRef.current.style.opacity = String(termVis * 0.55);
          endThreadsRef.current.style.clipPath = clipVal;
        }
        if (endPanelRef.current) {
          const dockT = curPhase === 'transition' ? ease.inOut3(invLerp(tr, 0.05, 1.1)) : 0;
          const px = lerp(g.panel.x, g.dock.x, dockT);
          const py = lerp(g.panel.y + (1 - termVis) * 16, g.dock.y, dockT);
          const pk = lerp(1, g.dock.k, dockT);
          endPanelRef.current.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(${pk.toFixed(4)})`;
          endPanelRef.current.style.opacity = String(termVis);
          endPanelRef.current.style.visibility = termVis > 0.005 ? 'visible' : 'hidden';
        }

        // 4. Header opacity fade-in at end of wipe
        if (headerWrapRef.current) {
          headerWrapRef.current.style.opacity = String(fadeOut);
          headerWrapRef.current.style.pointerEvents = fadeOut > 0.9 ? 'auto' : 'none';
        }

        // 5. Autoplay scroll advancement (smooth cinema pacing through all 84s)
        const as = autoScrollState.current;
        if (snap.textSound.typed < snap.textSound.count) as.typedAt = null;
        else as.typedAt ??= now;

        if (autoplayRef.current && curPhase === 'opening' && !gateOpenRef.current) {
          const dt = Math.min(0.1, (now - as.lastMs) / 1000);
          as.lastMs = now;
          const runway = scrollRunwayRef.current;
          if (runway) {
            const maxS = Math.max(1, runway.offsetHeight - window.innerHeight);
            if (getScrollProgress() >= 0.998) {
              setAutoplay(false);
            } else if (t > 0.05 || (as.typedAt !== null && (now - as.typedAt) / 1000 > 0.25)) {
              // Fast through opening prompt, crisp cinema pace through 3D chip/weave/bounce/compose
              const speedFactor = t < TIMELINE.tokens[0] - 0.8 ? 8 : 4.2;
              as.y = Math.min(maxS, as.y + (dt * speedFactor * maxS) / TIMELINE.end);
              window.scrollTo(0, as.y);
            }
          }
        } else {
          as.lastMs = now;
          as.y = window.scrollY;
        }

        // 6. Scroll cue visibility
        if (scrollCueRef.current) {
          const idleMs = now - lastScrollMsRef.current;
          const showCue =
            curPhase === 'opening' &&
            !gateOpenRef.current &&
            !autoplayRef.current &&
            t < TIMELINE.term[0] &&
            (t < 1.2 || idleMs > 1800);
          scrollCueRef.current.setAttribute('data-show', String(showCue));
        }
      },
    });

    openingCtrlRef.current = ctrl;
    measureGeometry();

    if (debugT !== null) {
      requestAnimationFrame(() => scrollToFraction(clamp(debugT / TIMELINE.end), true));
    }
    if (debugTr !== null) {
      requestAnimationFrame(() => {
        scrollToFraction(1, true);
        ctrl.jump();
        setPhase('transition');
      });
    }

    // Pointer interaction for floating sparkles
    const onPtrMove = (e: PointerEvent) => ctrl.touch.move(e.clientX, e.clientY);
    const onPtrDown = (e: PointerEvent) => {
      if ((e.target as Element)?.closest?.('button, a, input')) return;
      ctrl.touch.down(e.clientX, e.clientY);
      audioRef.current?.accent('tap', (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1);
    };
    const onPtrLeave = () => ctrl.touch.leave();

    window.addEventListener('pointermove', onPtrMove, { passive: true });
    window.addEventListener('pointerdown', onPtrDown, { passive: true });
    document.addEventListener('pointerleave', onPtrLeave);

    return () => {
      window.removeEventListener('pointermove', onPtrMove);
      window.removeEventListener('pointerdown', onPtrDown);
      document.removeEventListener('pointerleave', onPtrLeave);
      ctrl.destroy();
      openingCtrlRef.current = null;
    };
  }, [lang, phase === 'site']);

  // Reset header opacity when fully in site phase
  useEffect(() => {
    if (phase === 'site' && headerWrapRef.current) {
      headerWrapRef.current.style.opacity = '1';
      headerWrapRef.current.style.pointerEvents = 'auto';
    }
  }, [phase]);

  // Esc key closes modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCommunityOpen(false);
        setGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Scroll listener drives contextual tour navbar visibility & active horizontal chapter (in site phase)
  useEffect(() => {
    if (phase !== 'site') {
      setShowTourNav(false);
      return;
    }
    const onScroll = () => {
      const el = tourSectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const navH = 66;
      const vh = window.innerHeight;
      const scrollable = Math.max(1, el.offsetHeight - (vh - navH));
      const scrolledIn = navH - rect.top;

      const insideTour = rect.top <= navH + 12 && rect.bottom >= vh * 0.55;
      setShowTourNav(insideTour);

      if (scrolledIn >= 0) {
        const frac = Math.min(0.9999, Math.max(0, scrolledIn / scrollable));
        const idx = Math.min(CHAPTER_COUNT - 1, Math.floor(frac * CHAPTER_COUNT));
        setActiveChapter(idx);
      } else {
        setActiveChapter(0);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [phase]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const scrollToChapter = useCallback((idx: number) => {
    const el = tourSectionRef.current;
    if (!el) return;
    const navH = 66;
    const vh = window.innerHeight;
    const scrollable = Math.max(1, el.offsetHeight - (vh - navH));
    const sectionTop = el.getBoundingClientRect().top + window.scrollY;
    const targetY = sectionTop - navH + ((idx + 0.15) / CHAPTER_COUNT) * scrollable;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'zh-CN' ? 'en' : 'zh-CN'));
  }, []);

  const handleGateStart = useCallback(() => {
    gateIdleRef.current = false;
    openingCtrlRef.current?.setPaused(false);
    openingCtrlRef.current?.retype(1.05);
    audioRef.current?.enable().then((ok) => setSoundOn(ok));
  }, []);

  const handleGateDone = useCallback(() => {
    gateIdleRef.current = false;
    document.documentElement.style.overflow = '';
    openingCtrlRef.current?.setPaused(false);
    setGateOpen(false);
    autoScrollState.current.lastMs = performance.now();
    autoScrollState.current.y = 0;
    setAutoplay(true);
  }, []);

  const getCaretRect = useCallback(() => {
    return document.querySelector('.intro-stage .caret')?.getBoundingClientRect() ?? null;
  }, []);

  const renderScrambleChars = (text: string) =>
    [...text].map((ch, idx) => (
      <span key={idx} className="dc" data-c={ch}>
        {ch}
      </span>
    ));

  return (
    <>
      {/* Fixed Header (hidden during dark opening, smoothly fades in at end of luminous wipe) */}
      <div
        ref={headerWrapRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 60,
          opacity: phase === 'site' ? 1 : 0,
          pointerEvents: phase === 'site' ? 'auto' : 'none',
        }}
      >
        <Header
          lang={lang}
          onToggleLang={toggleLang}
          showTourNav={showTourNav && phase === 'site'}
          activeChapter={activeChapter}
          onSelectChapter={scrollToChapter}
          onOpenCommunity={() => setCommunityOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onScrollTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        />
      </div>

      {/* 1200vh Vertical Scroll Runway during Opening Phase */}
      {phase === 'opening' && (
        <section
          ref={scrollRunwayRef}
          className="home-scroll"
          style={{ height: `${OPENING_RUNWAY_VH}vh` }}
          aria-label="Opening animation runway"
        />
      )}

      {/* Main Light Swiss Architectural Website (mounted behind the laser wipe during 'transition' and full in 'site') */}
      {phase !== 'opening' && (
        <main className="home-site" data-phase={phase}>
          <section className="hero-x mh-grid-surface" id="cli">
            <FlowCurvesBg focusX={0.7} focusY={0.52} count={32} accents={4} seed={11} />

            <div className="hero-grid">
              <div className="hero-copy">
                <h1 className="hero-title" ref={heroTitleRef} aria-label={`${copy.hero.line1} ${copy.hero.line2Lead}${copy.hero.line2Accent}`}>
                  <span aria-hidden="true">{renderScrambleChars(copy.hero.line1)}</span>
                  <br />
                  <span aria-hidden="true">
                    {renderScrambleChars(copy.hero.line2Lead)}
                    <span className="accent">{renderScrambleChars(copy.hero.line2Accent)}</span>
                  </span>
                </h1>
                <div className="hero-sub-en">{copy.hero.enSub}</div>
                <p className="hero-desc">{copy.hero.desc}</p>

                <button
                  type="button"
                  className="hero-replay-link"
                  onClick={handleReplayOpening}
                >
                  <Play size={12} fill="currentColor" />
                  <span>{copy.hero.replayIntro}</span>
                </button>
              </div>

              <div
                ref={heroPanelHostRef}
                className="hx-panel-dock-host"
                style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}
              >
                <InstallCard
                  lang={lang}
                  theme="light"
                  tab={installTab}
                  onTabChange={setInstallTab}
                  onReplayOpening={handleReplayOpening}
                  onToast={showToast}
                />
              </div>
            </div>
          </section>

          {phase === 'site' && (
            <>
              <ProductTour
                lang={lang}
                sectionRef={tourSectionRef}
                activeChapter={activeChapter}
                onSelectChapter={scrollToChapter}
                onOpenGuide={() => setGuideOpen(true)}
              />

              <section className="finale-section mh-grid-surface" id="start">
                <h2 className="finale-title">{copy.finale.title}</h2>
                <div className="finale-card-wrap">
                  <InstallCard
                    lang={lang}
                    theme="light"
                    tab={installTab}
                    onTabChange={setInstallTab}
                    onReplayOpening={handleReplayOpening}
                    onToast={showToast}
                  />
                </div>
                <button
                  type="button"
                  className="finale-guide-btn"
                  onClick={() => setGuideOpen(true)}
                >
                  <span>{copy.finale.guideCta}</span>
                  <ArrowUpRight size={14} />
                </button>
              </section>

              <footer className="site-footer">
                <span>{copy.footer.brand}</span>
                <span>{copy.footer.icp}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
                  <span>{copy.footer.copyright}</span>
                  <button
                    type="button"
                    onClick={handleReplayOpening}
                    style={{
                      background: 'none',
                      border: 0,
                      padding: 0,
                      color: 'var(--orange-deep)',
                      fontFamily: 'var(--mono)',
                      fontSize: 11,
                      letterSpacing: '0.08em',
                    }}
                  >
                    ↺ {copy.footer.replay}
                  </button>
                </span>
              </footer>
            </>
          )}
        </main>
      )}

      {/* Fullscreen WebGL Opening Stage Curtain (clipped away by luminous laser wipe!) */}
      {phase !== 'site' && (
        <>
          <div className="monitor-window" ref={monitorWinRef} data-phase={phase}>
            <div className="window-content">
              <div className="opening-stage" ref={stageHostRef} />
            </div>
          </div>

          {/* Dark End-Stage Flowing Bezier Threads */}
          <div className="end-threads" ref={endThreadsRef} style={{ opacity: 0 }}>
            <FlowCurvesBg focusX={0.5} focusY={0.6} count={36} accents={4} seed={3} theme="dark" />
          </div>

          {/* Animated Lockup Wordmark ("Motion 帧驭 / Harness") */}
          <div className="lk-wordmark" ref={wordmarkWrapRef} style={{ visibility: 'hidden' }} aria-hidden="true">
            <AnimatedWordmark progress={wordmarkProg} ink="#f2f2ef" />
          </div>

          {/* Floating Dark->Light Morphing InstallCard (appears at t=82.2s -> docks into Hero!) */}
          <div className="end-panel" ref={endPanelRef} style={{ visibility: 'hidden', opacity: 0 }}>
            <InstallCard
              lang={lang}
              theme={phase === 'opening' ? 'dark' : 'light'}
              tab={installTab}
              onTabChange={setInstallTab}
              onReplayOpening={() => {
                scrollToFraction(0, true);
                openingCtrlRef.current?.jump();
                openingCtrlRef.current?.retype(0.35);
                setAutoplay(true);
              }}
              onExploreMore={startLuminousWipe}
              onToast={showToast}
            />
          </div>

          {/* Glowing Horizontal Laser Scanline Wipe (.home-line) */}
          <div className="home-line" ref={laserLineRef} style={{ visibility: 'hidden' }} aria-hidden="true" />

          {/* Top-Right Cinema Controls (Autoplay, Skip, Language, Sound) */}
          {phase === 'opening' && (
            <div className="opening-controls">
              {!gateOpen && !atEndStage && (
                <button
                  type="button"
                  className="og-ctrl-btn"
                  onClick={() => {
                    autoScrollState.current.lastMs = performance.now();
                    autoScrollState.current.y = window.scrollY;
                    setAutoplay((a) => !a);
                  }}
                >
                  {autoplay ? <Pause size={12} /> : <Play size={12} />}
                  <span>{autoplay ? copy.gate.pause : lang === 'zh-CN' ? '自动播放' : 'Autoplay'}</span>
                </button>
              )}
              {!atEndStage && (
                <button type="button" className="og-ctrl-btn" onClick={handleSkipOpening}>
                  <span>{copy.gate.skip}</span>
                  <SkipForward size={12} />
                </button>
              )}
              <button type="button" className="og-ctrl-btn" onClick={toggleLang}>
                <Globe size={12} />
                <span>{lang === 'zh-CN' ? 'EN' : '中文'}</span>
              </button>
              {!gateOpen && (
                <button
                  type="button"
                  className="og-ctrl-btn icon-only"
                  onClick={toggleSound}
                  title={soundOn ? 'Mute' : 'Unmute'}
                >
                  {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
                </button>
              )}
            </div>
          )}

          {/* Bottom Scroll Cue */}
          <div className="scroll-cue" ref={scrollCueRef} data-show="false" aria-hidden="true">
            <small>{lang === 'zh-CN' ? '建议佩戴耳机体验' : 'HEADPHONES RECOMMENDED'}</small>
            <b>{lang === 'zh-CN' ? '向下滚动' : 'SCROLL DOWN'}</b>
            <i />
          </div>

          {/* Right-Hand 9-Stage Rail + Telemetry Host */}
          <div className="home-hud" ref={hudHostRef} />

          {/* Opening Gate Geodesic Gabriel Sphere -> Caret Implosion */}
          {phase === 'opening' && gateOpen && (
            <OpeningGate
              lang={lang}
              getCaretRect={getCaretRect}
              onStart={handleGateStart}
              onDone={handleGateDone}
            />
          )}
        </>
      )}

      {communityOpen && (
        <CommunityModal
          lang={lang}
          onClose={() => setCommunityOpen(false)}
          onToast={showToast}
        />
      )}

      {guideOpen && (
        <GuideModal
          lang={lang}
          onClose={() => setGuideOpen(false)}
          onToast={showToast}
        />
      )}

      {toastMsg && <div className="mh-toast">{toastMsg}</div>}
    </>
  );
};

export default App;
