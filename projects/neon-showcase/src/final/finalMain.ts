import './final.css';
import {
  appState,
  applySpectrumCSS,
  GAS_SPECTRA,
  GasSpectrumId,
  getSpectrum,
  isXRayOn,
  notifyState,
  setSpectrum,
  setTimeScale,
  toggleXRay,
  triggerShockwave,
} from '../engine/state';
import { DepthWorldEngine } from '../depth/depthWorldGL';
import { FluidPrismEngine } from '../engine/fluidPrismGL';
import { PhotonFieldEngine, PhotonFormation } from '../engine/photonFieldGL';
import { CymaticsLabEngine, LabShaderMode } from '../engine/cymaticsLabGL';
import { NeonAudioSynth } from '../engine/audioSynth';
import { NeuralTreeEngine, ReasoningMode, Tesseract4DEngine } from '../engine/microVisuals';
import {
  initMagneticElements,
  initSpecularCards,
  MarqueeVelocityController,
  OpticalCursorController,
} from '../engine/interactions';

function bootstrapFinalFusion(): void {
  applySpectrumCSS(getSpectrum());

  // 1. Instantiate Battle-Tested V2 + V1 Engines (zero duplicate shader code!)
  const tunnelCanvas = document.getElementById('fusion-tunnel-canvas') as HTMLCanvasElement;
  const prismCanvas = document.getElementById('fusion-prism-canvas') as HTMLCanvasElement;
  const photonCanvas = document.getElementById('fusion-photon-canvas') as HTMLCanvasElement;
  const treeCanvas = document.getElementById('fusion-tree-canvas') as HTMLCanvasElement;
  const tesseractCanvas = document.getElementById('fusion-tesseract-canvas') as HTMLCanvasElement;
  const cymaticsCanvas = document.getElementById('fusion-cymatics-canvas') as HTMLCanvasElement;

  const audio = new NeonAudioSynth();
  const tunnel = new DepthWorldEngine(tunnelCanvas);
  const prism = new FluidPrismEngine(prismCanvas);
  const photons = new PhotonFieldEngine(photonCanvas);
  const neuralTree = new NeuralTreeEngine(treeCanvas, document.getElementById('fusion-tree-stats'));
  const tesseract = new Tesseract4DEngine(tesseractCanvas, document.getElementById('fusion-tesseract-readout'));
  const cymatics = new CymaticsLabEngine(cymaticsCanvas, (nx, ny) => {
    if (!appState.audioEnabled) void audio.enable();
    audio.playPluck(nx, ny);
  });

  // Start Chapter 04 directly on the jaw-dropping Interstellar Kerr Black Hole!
  cymatics.params.mode = 'lensing';

  const cursorCtrl = new OpticalCursorController();
  const marqueeCtrl = new MarqueeVelocityController();
  initMagneticElements(() => audio.playTick(false));
  initSpecularCards();

  // 2. Strict Viewport Visibility Culling (locked 60–120fps across the entire fusion!)
  let reasonVisible = false;
  photons.setVisible(false);
  cymatics.setVisible(false);

  const reasonSection = document.getElementById('ch-reason');
  const visIO = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.target === photonCanvas) photons.setVisible(e.isIntersecting);
        if (e.target === cymaticsCanvas) cymatics.setVisible(e.isIntersecting);
        if (e.target === reasonSection) reasonVisible = e.isIntersecting;
      }
    },
    { rootMargin: '200px' }
  );
  visIO.observe(photonCanvas);
  visIO.observe(cymaticsCanvas);
  if (reasonSection) visIO.observe(reasonSection);

  // 3. Supernova & Gravity Singularity Hold Interaction
  const detonateSupernova = (nx = 0.5, ny = 0.5) => {
    triggerShockwave(nx, ny);
    prism.burstSupernova(nx, ny);
    audio.playSupernova();
  };

  let holdStart = 0;
  window.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && t.closest('button, a, input, aside, .cmd-panel, .stage-dock, .top-hud')) return;
    appState.isPointerDown = true;
    holdStart = performance.now();
  });
  window.addEventListener('pointerup', () => {
    if (!appState.isPointerDown) return;
    const heldMs = performance.now() - holdStart;
    appState.isPointerDown = false;
    if (heldMs > 300) detonateSupernova(appState.pointer.nx, appState.pointer.ny);
  });

  // 4. Reactive HUD & Controls
  const btnXray = document.getElementById('btn-xray')!;
  const btnMonolithXray = document.getElementById('monolith-xray-btn')!;
  const btnAudio = document.getElementById('btn-audio')!;
  const btnHeroSynth = document.getElementById('hero-synth-btn')!;
  const btnLabAudio = document.getElementById('lab-audio-toggle')!;
  const hudAtomic = document.getElementById('hud-atomic-badge')!;
  const footerSpec = document.getElementById('footer-spec-info')!;

  const syncUI = () => {
    const s = getSpectrum();
    hudAtomic.textContent = `${s.atomicNumber} ${s.symbol} · ${s.wavelengths.split('·')[0].trim()}`;
    footerSpec.textContent = `${s.symbol} · ${s.atomicNumber} · ${s.wavelengths}`;

    const xOn = isXRayOn();
    btnXray.classList.toggle('active', xOn);
    btnXray.textContent = xOn ? '◉ X-RAY ON' : '◎ X-RAY';
    btnMonolithXray.textContent = xOn ? '◉ CLOSE SDF BLUEPRINT' : '◎ INSPECT SDF BLUEPRINT (X)';

    btnAudio.classList.toggle('active', appState.audioEnabled);
    btnAudio.textContent = appState.audioEnabled ? '♪ SYNTH ON' : '♪ SYNTH OFF';
    btnHeroSynth.innerHTML = appState.audioEnabled
      ? '<span>◉</span> SYNTH RESONATING'
      : '<span>◈</span> IGNITE PROCEDURAL SYNTH';
    btnLabAudio.textContent = appState.audioEnabled ? '♪ MUTE SYNTH' : '♪ ENABLE SYNTH';

    document.querySelectorAll<HTMLButtonElement>('[data-spectrum]').forEach((b) => {
      b.classList.toggle('active', b.dataset.spectrum === appState.spectrumId);
    });
  };
  appState.listeners.add(syncUI);
  syncUI();

  const handleXRay = () => {
    audio.playTick(true);
    toggleXRay();
  };
  btnXray.addEventListener('click', handleXRay);
  btnMonolithXray.addEventListener('click', handleXRay);

  const handleAudio = () => {
    void audio.toggle();
  };
  btnAudio.addEventListener('click', handleAudio);
  btnHeroSynth.addEventListener('click', handleAudio);
  btnLabAudio.addEventListener('click', handleAudio);

  document.querySelectorAll<HTMLButtonElement>('[data-spectrum]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSpectrum(btn.dataset.spectrum as GasSpectrumId);
      audio.playTick(true);
      prism.burstSupernova(0.54, 0.5);
    });
  });

  // Chapter 02: Photon Formations + Arbitrary Text Crystallizer
  const formTabs = document.querySelectorAll<HTMLButtonElement>('[data-formation]');
  formTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      formTabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      photons.setFormation(btn.dataset.formation as PhotonFormation);
      audio.playTick(true);
    });
  });

  const crystForm = document.getElementById('fusion-cryst-form') as HTMLFormElement;
  const crystInput = document.getElementById('fusion-cryst-input') as HTMLInputElement;
  crystForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = crystInput.value.trim() || 'NEON';
    formTabs.forEach((b) => b.classList.toggle('active', b.dataset.formation === 'text'));
    photons.crystallizeText(val);
    audio.playPluck(0.62, 0.8);
  });

  // Chapter 03: Tree-of-Thought Reasoning Depth
  const reasonBtns = document.querySelectorAll<HTMLButtonElement>('[data-reason]');
  reasonBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      reasonBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      neuralTree.regenerate(btn.dataset.reason as ReasoningMode);
      audio.playTick(true);
    });
  });
  document.getElementById('btn-resynth')?.addEventListener('click', () => {
    neuralTree.regenerate();
    audio.playTick(true);
  });

  // Chapter 04: Kerr Singularity / Cymatics / Ferrofluid / Prism Console
  const labNames: Record<LabShaderMode, string> = {
    lensing: 'SHADER // 01 KERR GRAVITATIONAL LENSING',
    cymatics: 'SHADER // 02 QUANTUM CYMATICS',
    ferrofluid: 'SHADER // 03 MAGNETIC FERROFLUID',
    prism: 'SHADER // 04 PRISM INTERFEROMETER',
  };
  const labLabel = document.getElementById('fusion-lab-label')!;
  const modeBtns = document.querySelectorAll<HTMLButtonElement>('[data-lab-mode]');
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      modeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const m = btn.dataset.labMode as LabShaderMode;
      cymatics.params.mode = m;
      labLabel.textContent = labNames[m];
      audio.playPluck(0.4 + Math.random() * 0.4, 0.75);
    });
  });

  const bindSl = (id: string, outId: string, key: 'dispersion' | 'entropy' | 'viscosity' | 'resonance') => {
    const sl = document.getElementById(id) as HTMLInputElement;
    const out = document.getElementById(outId) as HTMLOutputElement;
    sl.addEventListener('input', () => {
      const v = parseFloat(sl.value);
      cymatics.params[key] = v;
      out.textContent = v.toFixed(2);
    });
  };
  bindSl('f-sl-disp', 'f-out-disp', 'dispersion');
  bindSl('f-sl-ent', 'f-out-ent', 'entropy');
  bindSl('f-sl-visc', 'f-out-visc', 'viscosity');
  bindSl('f-sl-res', 'f-out-res', 'resonance');

  document.getElementById('lab-supernova-btn')?.addEventListener('click', () => detonateSupernova(0.5, 0.5));
  document.getElementById('finale-supernova-btn')?.addEventListener('click', () => detonateSupernova(0.5, 0.5));

  // 5. ⌘K Optical Command Deck
  const cmdBackdrop = document.getElementById('cmd-backdrop')!;
  const openCmd = () => {
    cmdBackdrop.classList.add('open');
    audio.playTick(true);
  };
  const closeCmd = () => cmdBackdrop.classList.remove('open');

  document.getElementById('btn-cmd')?.addEventListener('click', openCmd);
  document.getElementById('finale-cmd-btn')?.addEventListener('click', openCmd);
  cmdBackdrop.addEventListener('click', (e) => {
    if (e.target === cmdBackdrop) closeCmd();
  });

  cmdBackdrop.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((b) => {
    b.addEventListener('click', () => {
      document.getElementById(b.dataset.jump!)?.scrollIntoView({ behavior: 'smooth' });
      closeCmd();
    });
  });
  cmdBackdrop.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach((b) => {
    b.addEventListener('click', () => {
      const c = b.dataset.cmd!;
      audio.playTick(true);
      if (c === 'xray') toggleXRay();
      else if (c === 'audio') void audio.toggle();
      else if (c === 'supernova') detonateSupernova(0.5, 0.5);
      else if (c === 'time-slow') setTimeScale(0.25);
      else if (c === 'time-normal') setTimeScale(1.0);
      else if (c === 'time-fast') setTimeScale(2.2);
      else if (c.startsWith('spec-')) {
        const id = c.replace('spec-', '') as GasSpectrumId;
        if (GAS_SPECTRA[id]) {
          setSpectrum(id);
          prism.burstSupernova(0.5, 0.5);
        }
      }
      closeCmd();
    });
  });

  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea';
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdBackdrop.classList.contains('open')) closeCmd();
      else openCmd();
      return;
    }
    if (e.key === 'Escape') {
      closeCmd();
      return;
    }
    if (!typing && e.key.toLowerCase() === 'x' && !e.repeat) {
      appState.xrayHold = true;
      notifyState();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'x' && appState.xrayHold) {
      appState.xrayHold = false;
      notifyState();
    }
  });

  // 6. Seamless V2 Z-Axis Tunnel -> V1 Fluid+Prism Scroll Choreography
  const descentTrack = document.getElementById('ch-descent')!;
  const zMetersEl = document.getElementById('z-meters')!;
  const zWarpEl = document.getElementById('z-warp')!;
  const scrollBar = document.getElementById('scroll-progress-line')!;
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.hud-nav a'));
  const chapterIds = ['ch-descent', 'ch-monolith', 'ch-memory', 'ch-reason', 'ch-singularity'];

  const zBeats = [
    { el: document.querySelector<HTMLElement>('[data-zbeat="0"]')!, anchor: 0.0, front: true },
    { el: document.querySelector<HTMLElement>('[data-zbeat="1"]')!, anchor: 0.62, front: false },
  ];

  let targetDescent = 0;
  let smoothDescent = 0;
  let targetTunnelAlpha = 1;
  let smoothTunnelAlpha = 1;
  let smoothWarp = 0;
  let bankX = 0;
  let bankY = 0;

  const updateScroll = () => {
    const y = window.scrollY;
    const vh = Math.max(1, window.innerHeight);
    const maxDoc = Math.max(1, document.documentElement.scrollHeight - vh);
    const descentSpan = Math.max(1, descentTrack.offsetHeight - vh);

    // Chapter 00 Z-Axis Descent progress (0..1)
    targetDescent = Math.max(0, Math.min(1, y / descentSpan));

    // Seamless crossfade from V2 Hyperspace Tunnel -> V1 5-Band Prism World right at tunnel exit
    const exitStart = descentSpan * 0.78;
    const exitEnd = descentSpan + vh * 0.42;
    targetTunnelAlpha = y <= exitStart ? 1 : y >= exitEnd ? 0 : 1 - (y - exitStart) / Math.max(1, exitEnd - exitStart);

    // Map V1 Fluid+Prism scroll progress smoothly AFTER emerging from Chapter 00!
    const postDescentSpan = Math.max(1, maxDoc - descentSpan);
    const v1Progress = Math.max(0, Math.min(1, (y - descentSpan) / postDescentSpan));

    appState.scroll.velocity = (y - appState.scroll.y) / 40;
    appState.scroll.y = y;
    appState.scroll.progress = v1Progress;
    scrollBar.style.width = `${(Math.min(1, y / maxDoc) * 100).toFixed(2)}%`;

    // Accurate document-coordinate chapter highlighting
    const probe = y + vh * 0.42;
    let activeIdx = 0;
    chapterIds.forEach((id, idx) => {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top + y <= probe) activeIdx = idx;
    });
    navLinks.forEach((a, idx) => a.classList.toggle('active', idx === activeIdx));
  };

  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', () => {
    tunnel.resize();
    prism.resize();
    photons.resize();
    cymatics.resize();
    updateScroll();
  });
  updateScroll();

  const updateZBeats = () => {
    const p = smoothDescent;
    zMetersEl.textContent = `${(p * 300).toFixed(1).padStart(5, '0')}m`;
    zWarpEl.textContent = `${Math.abs(smoothWarp).toFixed(2)} c`;

    for (let i = 0; i < zBeats.length; i++) {
      const b = zBeats[i];
      const delta = b.anchor - p;
      let tz: number;
      let opacity: number;

      if (i === 0) {
        tz = Math.max(0, -delta) * 860;
        const t = Math.max(0, Math.min(1, 1 - Math.max(0, -delta) / 0.34));
        opacity = t * t;
      } else {
        if (delta >= 0) {
          tz = -delta * 960;
          const t = Math.max(0, Math.min(1, 1 - delta / 0.42));
          opacity = t * t * (3 - 2 * t);
        } else {
          tz = -delta * 920;
          const t = Math.max(0, Math.min(1, 1 - (-delta) / 0.34));
          opacity = t * t;
        }
      }

      const front = opacity > 0.45;
      if (front !== b.front) {
        b.el.classList.toggle('is-front', front);
        b.front = front;
      }
      if (opacity < 0.01) {
        b.el.style.visibility = 'hidden';
        b.el.style.opacity = '0';
      } else {
        b.el.style.visibility = 'visible';
        b.el.style.opacity = opacity.toFixed(3);
        b.el.style.transform = `translate3d(0, 0, ${tz.toFixed(1)}px)`;
      }
    }
  };

  // 7. Master 60–120Hz Render Loop (Strict Non-Overlapping Background Execution!)
  let lastNow = performance.now();

  const frame = (now: number) => {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    // Smooth camera & warp kinematics
    const prevDescent = smoothDescent;
    smoothDescent += (targetDescent - smoothDescent) * Math.min(1, rawDt * 7.5);
    const instWarp = ((smoothDescent - prevDescent) / Math.max(0.004, rawDt)) * 2.4;
    smoothWarp += (Math.max(-2.4, Math.min(2.4, instWarp)) - smoothWarp) * Math.min(1, rawDt * 8.5);

    smoothTunnelAlpha += (targetTunnelAlpha - smoothTunnelAlpha) * Math.min(1, rawDt * 8.0);
    bankX += ((appState.pointer.nx - 0.5) * 2 - bankX) * Math.min(1, rawDt * 6.0);
    bankY += ((appState.pointer.ny - 0.5) * 2 - bankY) * Math.min(1, rawDt * 6.0);

    appState.scroll.smoothVelocity += (appState.scroll.velocity - appState.scroll.smoothVelocity) * Math.min(1, rawDt * 8);
    appState.scroll.velocity *= 0.85;

    const gravTarget = appState.isPointerDown ? 1 : 0;
    appState.gravityHold += (gravTarget - appState.gravityHold) * Math.min(1, rawDt * (appState.isPointerDown ? 4.2 : 8.5));
    if (appState.shockwave > 0) appState.shockwave = Math.max(0, appState.shockwave - rawDt * 1.15);

    const fftBins = audio.update(appState.pointer.nx, appState.pointer.ny);

    // BACKGROUND A: V2 Z-Axis Hyperspace Tunnel (ONLY runs while visible in Chapter 00!)
    if (smoothTunnelAlpha > 0.01) {
      tunnelCanvas.style.visibility = 'visible';
      tunnelCanvas.style.opacity = smoothTunnelAlpha.toFixed(3);
      tunnel.render(rawDt, {
        cameraZ: smoothDescent * 34.0,
        depthNorm: smoothDescent * 0.45,
        warpSpeed: smoothWarp,
        bankX,
        bankY,
      });
      updateZBeats();
    } else {
      tunnelCanvas.style.visibility = 'hidden';
      tunnelCanvas.style.opacity = '0';
    }

    // BACKGROUND B: V1 Navier-Stokes Fluid + 5-Band Optical Prism (ONLY runs once emerging from Chapter 00!)
    if (smoothTunnelAlpha < 0.99) {
      prism.render(rawDt);
    }

    // SECONDARY STAGES (strictly paused offscreen!)
    photons.render(rawDt);
    if (reasonVisible) {
      neuralTree.render(rawDt);
      tesseract.render(rawDt);
    }
    cymatics.render(rawDt, fftBins);

    cursorCtrl.update(rawDt);
    marqueeCtrl.update(rawDt);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrapFinalFusion();
