import './styles.css';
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
} from './engine/state';
import { FluidPrismEngine } from './engine/fluidPrismGL';
import { PhotonFieldEngine, PhotonFormation } from './engine/photonFieldGL';
import { CymaticsLabEngine, LabShaderMode } from './engine/cymaticsLabGL';
import { NeonAudioSynth } from './engine/audioSynth';
import {
  LatentWaveEngine,
  NeuralTreeEngine,
  OscilloscopeEngine,
  ReasoningMode,
  Tesseract4DEngine,
} from './engine/microVisuals';
import {
  initMagneticElements,
  initScrollReveals,
  initSpecularCards,
  MarqueeVelocityController,
  OpticalCursorController,
} from './engine/interactions';

function runIgnitionSequence(): void {
  const loader = document.getElementById('ignition-loader');
  const fill = document.getElementById('ignition-fill');
  const kv = document.getElementById('ignition-kv');
  if (!loader || !fill || !kv) return;

  const start = performance.now();
  const duration = 850;
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / duration);
    const ease = 1 - Math.pow(1 - p, 3);
    fill.style.width = `${(ease * 100).toFixed(1)}%`;
    kv.textContent = `${(ease * 10).toFixed(2)} kV`;
    if (p < 1) {
      requestAnimationFrame(step);
    } else {
      setTimeout(() => {
        loader.classList.add('dismissed');
        setTimeout(() => loader.remove(), 800);
      }, 120);
    }
  };
  requestAnimationFrame(step);
}

function bootstrap(): void {
  applySpectrumCSS(getSpectrum());
  runIgnitionSequence();

  // 1. Instantiate Core Real-Time Graphics & Audio Engines
  const fluidCanvas = document.getElementById('bg-fluid-canvas') as HTMLCanvasElement;
  const photonCanvas = document.getElementById('photon-canvas') as HTMLCanvasElement;
  const cymaticsCanvas = document.getElementById('cymatics-canvas') as HTMLCanvasElement;
  const treeCanvas = document.getElementById('neural-tree-canvas') as HTMLCanvasElement;
  const tesseractCanvas = document.getElementById('tesseract-canvas') as HTMLCanvasElement;
  const oscCanvas = document.getElementById('oscilloscope-canvas') as HTMLCanvasElement;
  const waveCanvas = document.getElementById('wave-matrix-canvas') as HTMLCanvasElement;

  const audio = new NeonAudioSynth();
  const fluid = new FluidPrismEngine(fluidCanvas);
  const photons = new PhotonFieldEngine(photonCanvas);
  const cymatics = new CymaticsLabEngine(cymaticsCanvas, (nx, ny) => {
    if (!appState.audioEnabled) {
      void audio.enable();
    }
    audio.playPluck(nx, ny);
  });
  const neuralTree = new NeuralTreeEngine(treeCanvas, document.getElementById('tree-stats'));
  const tesseract = new Tesseract4DEngine(tesseractCanvas, document.getElementById('tesseract-readout'));
  const oscilloscope = new OscilloscopeEngine(oscCanvas);
  const latentWave = new LatentWaveEngine(waveCanvas);

  const cursorCtrl = new OpticalCursorController();
  const marqueeCtrl = new MarqueeVelocityController();

  initMagneticElements(() => audio.playTick(false));
  initSpecularCards();
  initScrollReveals();

  // Pause offscreen heavy secondary canvases via IntersectionObserver for constant 60-120fps!
  let topologyVisible = true;
  const topologySection = document.getElementById('act-topology');
  const visibilityIO = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target === photonCanvas) photons.setVisible(entry.isIntersecting);
        if (entry.target === cymaticsCanvas) cymatics.setVisible(entry.isIntersecting);
        if (entry.target === topologySection) topologyVisible = entry.isIntersecting;
      }
    },
    { rootMargin: '250px' }
  );
  visibilityIO.observe(photonCanvas);
  visibilityIO.observe(cymaticsCanvas);
  if (topologySection) visibilityIO.observe(topologySection);

  // 2. Supernova Trigger Helper
  const detonateSupernova = (nx = 0.5, ny = 0.5) => {
    triggerShockwave(nx, ny);
    fluid.burstSupernova(nx, ny);
    audio.playSupernova();
  };

  // 3. Global Gravity Singularity Hold-to-Collapse & Release-to-Supernova
  let holdStart = 0;
  window.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, a, input, aside, .cmd-panel, .stage-dock, .top-hud')) return;
    appState.isPointerDown = true;
    holdStart = performance.now();
  });
  window.addEventListener('pointerup', () => {
    if (appState.isPointerDown) {
      const heldMs = performance.now() - holdStart;
      appState.isPointerDown = false;
      // Holding longer than 280ms unleashes a gravitational supernova on release!
      if (heldMs > 280) {
        detonateSupernova(appState.pointer.nx, appState.pointer.ny);
      }
    }
  });

  // 4. Reactive HUD Sync
  const btnXray = document.getElementById('btn-xray')!;
  const btnAudio = document.getElementById('btn-audio')!;
  const heroSynthBtn = document.getElementById('hero-synth-btn')!;
  const labAudioToggle = document.getElementById('lab-audio-toggle')!;
  const hudAtomic = document.getElementById('hud-atomic-badge')!;
  const footerSpec = document.getElementById('footer-spectrum-info')!;

  const syncUI = () => {
    const s = getSpectrum();
    hudAtomic.textContent = `${s.atomicNumber} ${s.symbol} · ${s.wavelengths.split('·')[0].trim()}`;
    footerSpec.textContent = `${s.symbol} · ${s.atomicNumber} · ${s.wavelengths}`;

    btnXray.classList.toggle('active', isXRayOn());
    btnXray.textContent = isXRayOn() ? '◉ X-RAY ON' : '◎ X-RAY';

    btnAudio.classList.toggle('active', appState.audioEnabled);
    btnAudio.textContent = appState.audioEnabled ? '♪ SYNTH ON' : '♪ SYNTH OFF';
    heroSynthBtn.innerHTML = appState.audioEnabled
      ? '<span>◉</span> SYNTH RESONATING'
      : '<span>◈</span> IGNITE PROCEDURAL SYNTH';
    labAudioToggle.textContent = appState.audioEnabled ? '♪ MUTE SYNTH' : '♪ ENABLE SYNTH';

    document.querySelectorAll<HTMLButtonElement>('[data-spectrum]').forEach((b) => {
      b.classList.toggle('active', b.dataset.spectrum === appState.spectrumId);
    });
  };
  appState.listeners.add(syncUI);
  syncUI();

  // 5. Wire Controls & Interactions
  btnXray.addEventListener('click', () => {
    audio.playTick(true);
    toggleXRay();
  });

  const handleAudioToggle = () => {
    void audio.toggle();
  };
  btnAudio.addEventListener('click', handleAudioToggle);
  heroSynthBtn.addEventListener('click', handleAudioToggle);
  labAudioToggle.addEventListener('click', handleAudioToggle);

  document.querySelectorAll<HTMLButtonElement>('[data-spectrum]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.spectrum as GasSpectrumId;
      setSpectrum(id);
      audio.playTick(true);
      fluid.burstSupernova(0.55, 0.5);
    });
  });

  // Act II: Photon Swarm Formations + Live 3D Text Crystallizer
  const formationTabs = document.querySelectorAll<HTMLButtonElement>('[data-formation]');
  formationTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      formationTabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.formation as PhotonFormation;
      photons.setFormation(mode);
      audio.playTick(true);
    });
  });

  const crystForm = document.getElementById('crystallize-form') as HTMLFormElement;
  const crystInput = document.getElementById('crystallize-input') as HTMLInputElement;
  crystForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = crystInput.value.trim() || 'NEON';
    formationTabs.forEach((b) => b.classList.toggle('active', b.dataset.formation === 'text'));
    photons.crystallizeText(val);
    audio.playPluck(0.62, 0.8);
  });

  // Act III: Tree-of-Thought Reasoning Dial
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

  // Act IV: Optical Resonance Shader Lab
  const labModeNames: Record<LabShaderMode, string> = {
    prism: 'SHADER // 01 PRISM INTERFEROMETER',
    ferrofluid: 'SHADER // 02 MAGNETIC FERROFLUID',
    cymatics: 'SHADER // 03 QUANTUM CYMATICS',
    lensing: 'SHADER // 04 KERR GRAVITATIONAL LENSING',
  };
  const labLabel = document.getElementById('lab-mode-label')!;
  const modeBtns = document.querySelectorAll<HTMLButtonElement>('[data-lab-mode]');
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      modeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const m = btn.dataset.labMode as LabShaderMode;
      cymatics.params.mode = m;
      labLabel.textContent = labModeNames[m];
      audio.playPluck(0.4 + Math.random() * 0.4, 0.75);
    });
  });

  const bindSlider = (id: string, outId: string, key: 'dispersion' | 'entropy' | 'viscosity' | 'resonance') => {
    const sl = document.getElementById(id) as HTMLInputElement;
    const out = document.getElementById(outId) as HTMLOutputElement;
    sl.addEventListener('input', () => {
      const v = parseFloat(sl.value);
      cymatics.params[key] = v;
      out.textContent = v.toFixed(2);
    });
  };
  bindSlider('sl-dispersion', 'out-dispersion', 'dispersion');
  bindSlider('sl-entropy', 'out-entropy', 'entropy');
  bindSlider('sl-viscosity', 'out-viscosity', 'viscosity');
  bindSlider('sl-resonance', 'out-resonance', 'resonance');

  document.getElementById('lab-supernova-btn')?.addEventListener('click', () => detonateSupernova(0.5, 0.5));
  document.getElementById('finale-supernova-btn')?.addEventListener('click', () => detonateSupernova(0.5, 0.5));

  // 6. ⌘K Optical Command Deck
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

  cmdBackdrop.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach((item) => {
    item.addEventListener('click', () => {
      const cmd = item.dataset.cmd!;
      audio.playTick(true);
      if (cmd === 'xray') toggleXRay();
      else if (cmd === 'audio') void audio.toggle();
      else if (cmd === 'supernova') detonateSupernova(0.5, 0.5);
      else if (cmd === 'time-slow') setTimeScale(0.25);
      else if (cmd === 'time-normal') setTimeScale(1.0);
      else if (cmd === 'time-overclock') setTimeScale(2.2);
      else if (cmd.startsWith('spec-')) {
        const specId = cmd.replace('spec-', '') as GasSpectrumId;
        if (GAS_SPECTRA[specId]) {
          setSpectrum(specId);
          fluid.burstSupernova(0.5, 0.5);
        }
      } else if (cmd.startsWith('jump-')) {
        const targetId = cmd.replace('jump-', '');
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }
      closeCmd();
    });
  });

  // Keyboard shortcuts: ⌘K / Ctrl+K for Command Deck, Hold X for Instant X-Ray Lens, ESC to close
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
      document.body.classList.toggle('xray-mode', isXRayOn());
      notifyState();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'x' && appState.xrayHold) {
      appState.xrayHold = false;
      document.body.classList.toggle('xray-mode', isXRayOn());
      notifyState();
    }
  });

  // Active nav highlight on scroll
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.hud-nav a'));
  const sectionIds = ['act-monolith', 'act-photons', 'act-topology', 'act-resonance'];
  const scrollBar = document.getElementById('scroll-progress-line');

  const updateScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.scrollY;
    appState.scroll.velocity = (y - appState.scroll.y) / 40;
    appState.scroll.y = y;
    appState.scroll.progress = Math.max(0, Math.min(1, y / maxScroll));
    if (scrollBar) {
      scrollBar.style.width = `${(appState.scroll.progress * 100).toFixed(2)}%`;
    }

    // Highlight active chapter in HUD
    let activeIdx = 0;
    const mid = y + window.innerHeight * 0.42;
    sectionIds.forEach((id, idx) => {
      const el = document.getElementById(id);
      if (el && el.offsetTop <= mid) activeIdx = idx;
    });
    navLinks.forEach((a, idx) => a.classList.toggle('active', idx === activeIdx));
  };
  window.addEventListener('scroll', updateScroll, { passive: true });
  updateScroll();

  window.addEventListener('resize', () => {
    fluid.resize();
    photons.resize();
    cymatics.resize();
  });

  // 7. Unified Master 120Hz Render Loop with Live Telemetry
  const fpsEl = document.getElementById('hud-fps');
  const msEl = document.getElementById('hud-ms');
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;

  const frame = (now: number) => {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Live FPS & Frame-Time telemetry
    fpsAccum += rawDt;
    fpsFrames++;
    if (fpsAccum >= 0.4) {
      appState.fps = fpsFrames / fpsAccum;
      appState.frameTimeMs = (fpsAccum / fpsFrames) * 1000;
      if (fpsEl) fpsEl.textContent = String(Math.round(appState.fps));
      if (msEl) msEl.textContent = `${appState.frameTimeMs.toFixed(1)}ms`;
      fpsAccum = 0;
      fpsFrames = 0;
    }

    // Smooth global physics states
    appState.scroll.smoothVelocity += (appState.scroll.velocity - appState.scroll.smoothVelocity) * Math.min(1, rawDt * 8);
    appState.scroll.velocity *= 0.85;

    const gravTarget = appState.isPointerDown ? 1.0 : 0.0;
    appState.gravityHold += (gravTarget - appState.gravityHold) * Math.min(1, rawDt * (appState.isPointerDown ? 4.2 : 8.5));

    if (appState.shockwave > 0) {
      appState.shockwave = Math.max(0, appState.shockwave - rawDt * 1.15);
    }

    // Update audio FFT
    const fftBins = audio.update(appState.pointer.nx, appState.pointer.ny);

    // Render all active engines cleanly
    fluid.render(rawDt);
    photons.render(rawDt);
    cymatics.render(rawDt, fftBins);
    if (topologyVisible) {
      neuralTree.render(rawDt);
      tesseract.render(rawDt);
      oscilloscope.render(rawDt);
      latentWave.render(rawDt);
    }
    cursorCtrl.update(rawDt);
    marqueeCtrl.update(rawDt);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
