import './depth.css';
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
import { DepthWorldEngine } from './depthWorldGL';
import { PhotonFieldEngine, PhotonFormation } from '../engine/photonFieldGL';
import { CymaticsLabEngine, LabShaderMode } from '../engine/cymaticsLabGL';
import { NeonAudioSynth } from '../engine/audioSynth';
import { NeuralTreeEngine, ReasoningMode, Tesseract4DEngine } from '../engine/microVisuals';
import { OpticalCursorController } from '../engine/interactions';

const MAX_DEPTH_M = 1000;
const STATIONS = [0, 200, 400, 600, 800, 1000];

function dismissLoader(): void {
  const loader = document.getElementById('depth-loader');
  if (!loader) return;
  setTimeout(() => {
    loader.classList.add('dismissed');
    setTimeout(() => loader.remove(), 750);
  }, 650);
}

function bootstrapDepth(): void {
  applySpectrumCSS(getSpectrum());
  dismissLoader();

  // 1. Instantiate Fullscreen WebGL2 Tunnel + Embedded Chamber Engines
  const worldCanvas = document.getElementById('depth-world-canvas') as HTMLCanvasElement;
  const photonCanvas = document.getElementById('depth-photon-canvas') as HTMLCanvasElement;
  const cymaticsCanvas = document.getElementById('depth-cymatics-canvas') as HTMLCanvasElement;
  const tesseractCanvas = document.getElementById('depth-tesseract-canvas') as HTMLCanvasElement;
  const treeCanvas = document.getElementById('depth-tree-canvas') as HTMLCanvasElement;

  const audio = new NeonAudioSynth();
  const world = new DepthWorldEngine(worldCanvas);
  const photons = new PhotonFieldEngine(photonCanvas);
  const cymatics = new CymaticsLabEngine(cymaticsCanvas, (nx, ny) => {
    if (!appState.audioEnabled) void audio.enable();
    audio.playPluck(nx, ny);
  });
  const tesseract = new Tesseract4DEngine(
    tesseractCanvas,
    document.getElementById('depth-tesseract-readout')
  );
  const neuralTree = new NeuralTreeEngine(
    treeCanvas,
    document.getElementById('depth-tree-stats')
  );
  const cursorCtrl = new OpticalCursorController();

  // 2. Virtual Z-Axis Camera State (0..1000 meters)
  let targetDepth = 0;
  let currentDepth = 0;
  let smoothWarpSpeed = 0;
  let bankX = 0;
  let bankY = 0;
  let lastInputTime = performance.now();
  let isHyperdrive = false;
  let keyFlightDir = 0; // -1 backward, +1 forward

  const jumpToDepth = (zMeters: number) => {
    targetDepth = Math.max(0, Math.min(MAX_DEPTH_M, zMeters));
    lastInputTime = performance.now();
    audio.playTick(true);
  };

  // Intercept wheel -> fly INWARD (+Z) instead of scrolling vertically!
  const cmdBackdrop = document.getElementById('cmd-backdrop')!;
  window.addEventListener(
    'wheel',
    (e) => {
      if (cmdBackdrop.classList.contains('open')) return;
      e.preventDefault();
      // Normalize trackpad vs mouse-wheel deltas cleanly
      const unitScale = e.deltaMode === 1 ? 26 : e.deltaMode === 2 ? 260 : 1;
      const delta = Math.max(-160, Math.min(160, e.deltaY * unitScale));
      targetDepth = Math.max(0, Math.min(MAX_DEPTH_M, targetDepth + delta * 0.42));
      lastInputTime = performance.now();
    },
    { passive: false }
  );

  // Touch vertical drag -> fly along Z-axis on touch devices
  let touchStartY = 0;
  let touching = false;
  window.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        touching = true;
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );
  window.addEventListener(
    'touchmove',
    (e) => {
      if (!touching || e.touches.length !== 1 || cmdBackdrop.classList.contains('open')) return;
      const dy = touchStartY - e.touches[0].clientY;
      touchStartY = e.touches[0].clientY;
      targetDepth = Math.max(0, Math.min(MAX_DEPTH_M, targetDepth + dy * 1.1));
      lastInputTime = performance.now();
    },
    { passive: true }
  );
  window.addEventListener('touchend', () => {
    touching = false;
  });

  // 3. Collect Chambers & HUD References (cached visibility/active flags to prevent DOM thrash)
  const cameraRig = document.getElementById('spatial-camera-rig')!;
  const chambers = Array.from(document.querySelectorAll<HTMLElement>('.depth-chamber')).map((el) => ({
    el,
    z: parseFloat(el.dataset.z || '0'),
    visible: false,
    active: false,
  }));
  const waypointBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-waypoint]'));
  const hudDepthEl = document.getElementById('hud-depth-m')!;
  const hudWarpEl = document.getElementById('hud-warp-vel')!;
  const hudFpsEl = document.getElementById('hud-fps')!;
  const railFill = document.getElementById('rail-progress-fill')!;
  const warpReticle = document.getElementById('warp-reticle')!;

  const btnXray = document.getElementById('btn-xray')!;
  const btnAudio = document.getElementById('btn-audio')!;
  const btnHeroSynth = document.getElementById('btn-hero-synth')!;
  const btnLabAudio = document.getElementById('depth-lab-audio')!;
  const btnWingXray = document.getElementById('btn-wing-xray')!;

  const syncUI = () => {
    btnXray.classList.toggle('active', isXRayOn());
    btnXray.textContent = isXRayOn() ? '◉ X-RAY ON' : '◎ X-RAY';
    btnWingXray.textContent = isXRayOn()
      ? '◉ DEACTIVATE TUNNEL X-RAY LENS'
      : '◎ ACTIVATE LIVE TUNNEL X-RAY LENS';

    btnAudio.classList.toggle('active', appState.audioEnabled);
    btnAudio.textContent = appState.audioEnabled ? '♪ SYNTH ON' : '♪ SYNTH OFF';
    btnHeroSynth.innerHTML = appState.audioEnabled
      ? '<span>◉</span> WARP SYNTH ACTIVE'
      : '<span>◈</span> IGNITE WARP SYNTH';
    btnLabAudio.textContent = appState.audioEnabled ? '♪ MUTE' : '♪ SYNTH';

    document.querySelectorAll<HTMLButtonElement>('[data-spectrum]').forEach((b) => {
      b.classList.toggle('active', b.dataset.spectrum === appState.spectrumId);
    });
  };
  appState.listeners.add(syncUI);
  syncUI();

  // 4. Wire Interactive Controls Across All 6 Chambers
  const detonateNova = () => {
    triggerShockwave(0.5, 0.5);
    audio.playSupernova();
  };

  waypointBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      jumpToDepth(parseFloat(btn.dataset.waypoint || '0'));
    });
  });

  document.getElementById('btn-launch-flight')?.addEventListener('click', () => jumpToDepth(200));
  document.getElementById('btn-warp-return')?.addEventListener('click', () => {
    detonateNova();
    jumpToDepth(0);
  });
  document.getElementById('btn-core-nova')?.addEventListener('click', detonateNova);
  document.getElementById('depth-lab-nova')?.addEventListener('click', detonateNova);

  btnXray.addEventListener('click', () => {
    audio.playTick(true);
    toggleXRay();
  });
  btnWingXray.addEventListener('click', () => {
    audio.playTick(true);
    toggleXRay();
  });

  const handleAudioToggle = () => {
    void audio.toggle();
  };
  btnAudio.addEventListener('click', handleAudioToggle);
  btnHeroSynth.addEventListener('click', handleAudioToggle);
  btnLabAudio.addEventListener('click', handleAudioToggle);

  document.querySelectorAll<HTMLButtonElement>('[data-spectrum]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSpectrum(btn.dataset.spectrum as GasSpectrumId);
      audio.playTick(true);
      triggerShockwave(0.5, 0.5);
    });
  });

  // Station 2 (400m): 32K Photon Swarm & 3D Text Crystallizer
  const formBtns = document.querySelectorAll<HTMLButtonElement>('[data-formation]');
  formBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      formBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      photons.setFormation(btn.dataset.formation as PhotonFormation);
      audio.playTick(true);
    });
  });
  const crystForm = document.getElementById('depth-cryst-form') as HTMLFormElement;
  const crystInput = document.getElementById('depth-cryst-input') as HTMLInputElement;
  crystForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = crystInput.value.trim() || 'NEON';
    formBtns.forEach((b) => b.classList.toggle('active', b.dataset.formation === 'text'));
    photons.crystallizeText(val);
    audio.playPluck(0.6, 0.8);
  });

  // Station 3 (600m): Tree-of-Thought Reasoning Depth
  const reasonBtns = document.querySelectorAll<HTMLButtonElement>('[data-reason]');
  reasonBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      reasonBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      neuralTree.regenerate(btn.dataset.reason as ReasoningMode);
      audio.playTick(true);
    });
  });

  // Station 4 (800m): Acoustic Singularity 4-Mode Shader Deck
  const labNames: Record<LabShaderMode, string> = {
    prism: 'Z // 800.0m · 01 PRISM INTERFEROMETER',
    ferrofluid: 'Z // 800.0m · 02 MAGNETIC FERROFLUID',
    cymatics: 'Z // 800.0m · 03 QUANTUM CYMATICS',
    lensing: 'Z // 800.0m · 04 KERR GRAVITATIONAL LENSING',
  };
  const labLabel = document.getElementById('depth-lab-label')!;
  const modeBtns = document.querySelectorAll<HTMLButtonElement>('[data-lab-mode]');
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      modeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const m = btn.dataset.labMode as LabShaderMode;
      cymatics.params.mode = m;
      labLabel.textContent = labNames[m];
      audio.playPluck(0.35 + Math.random() * 0.45, 0.75);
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
  bindSl('d-sl-disp', 'd-out-disp', 'dispersion');
  bindSl('d-sl-ent', 'd-out-ent', 'entropy');
  bindSl('d-sl-visc', 'd-out-visc', 'viscosity');
  bindSl('d-sl-res', 'd-out-res', 'resonance');

  // 5. ⌘K Spatial Command Deck
  const openCmd = () => {
    cmdBackdrop.classList.add('open');
    audio.playTick(true);
  };
  const closeCmd = () => cmdBackdrop.classList.remove('open');

  document.getElementById('btn-cmd')?.addEventListener('click', openCmd);
  cmdBackdrop.addEventListener('click', (e) => {
    if (e.target === cmdBackdrop) closeCmd();
  });

  cmdBackdrop.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((b) => {
    b.addEventListener('click', () => {
      jumpToDepth(parseFloat(b.dataset.jump || '0'));
      closeCmd();
    });
  });
  cmdBackdrop.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach((b) => {
    b.addEventListener('click', () => {
      const c = b.dataset.cmd!;
      audio.playTick(true);
      if (c === 'xray') toggleXRay();
      else if (c === 'audio') void audio.toggle();
      else if (c === 'supernova') detonateNova();
      else if (c === 'time-slow') setTimeScale(0.25);
      else if (c === 'time-normal') setTimeScale(1.0);
      else if (c === 'time-fast') setTimeScale(2.2);
      else if (c.startsWith('spec-')) {
        const id = c.replace('spec-', '') as GasSpectrumId;
        if (GAS_SPECTRA[id]) {
          setSpectrum(id);
          triggerShockwave(0.5, 0.5);
        }
      }
      closeCmd();
    });
  });

  // 6. Keyboard Controls: ⌘K, ESC, Space Hyperdrive, X X-Ray, Arrows/WS, 1-6 Waypoints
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
    if (typing) return;

    const k = e.key.toLowerCase();
    if (e.code === 'Space') {
      e.preventDefault();
      isHyperdrive = true;
    } else if (k === 'arrowdown' || k === 'w') {
      keyFlightDir = 1;
    } else if (k === 'arrowup' || k === 's') {
      keyFlightDir = -1;
    } else if (k === 'x' && !e.repeat) {
      appState.xrayHold = true;
      notifyState();
    } else if (k >= '1' && k <= '6') {
      const idx = parseInt(k, 10) - 1;
      if (STATIONS[idx] !== undefined) jumpToDepth(STATIONS[idx]);
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (e.code === 'Space') isHyperdrive = false;
    if (k === 'arrowdown' || k === 'w' || k === 'arrowup' || k === 's') keyFlightDir = 0;
    if (k === 'x' && appState.xrayHold) {
      appState.xrayHold = false;
      notifyState();
    }
  });

  window.addEventListener('resize', () => {
    world.resize();
    photons.resize();
    cymatics.resize();
  });

  // 7. True 3D CSS Perspective Spatial Projection Loop
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;

  const updateChambers3D = () => {
    // Bank the 3D DOM camera rig in lockstep with WebGL2 tunnel camera
    const tiltX = (-bankY * 5.2).toFixed(2);
    const tiltY = (bankX * 6.8).toFixed(2);
    cameraRig.style.transform = `rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;

    let nearestIdx = 0;
    let nearestDist = 9999;

    for (let i = 0; i < chambers.length; i++) {
      const ch = chambers[i];
      const dz = ch.z - currentDepth; // positive = ahead in tunnel, negative = passed behind camera
      const absDz = Math.abs(dz);
      if (absDz < nearestDist) {
        nearestDist = absDz;
        nearestIdx = i;
      }

      // Zero-reflow visibility culling (visibility: hidden preserves GPU layer without layout spikes!)
      if (dz < -120 || dz > 330) {
        if (ch.visible) {
          ch.el.style.visibility = 'hidden';
          ch.el.style.opacity = '0';
          ch.visible = false;
        }
        if (ch.active) {
          ch.el.classList.remove('is-active');
          ch.active = false;
        }
        continue;
      }

      if (!ch.visible) {
        ch.el.style.visibility = 'visible';
        ch.visible = true;
      }

      let tz: number;
      let opacity: number;

      if (dz >= 0) {
        // Pure GPU translate3d + smooth cubic opacity fade (ZERO per-frame filter: blur stalls!)
        tz = -dz * 6.8;
        const t = Math.max(0, Math.min(1, 1 - (dz - 48) / 225));
        opacity = t * t * (3 - 2 * t);
      } else {
        // Flies cleanly past camera eyes and fades smoothly without blurring the full framebuffer
        tz = -dz * 8.4;
        const t = Math.max(0, Math.min(1, 1 - (-dz - 22) / 84));
        opacity = t * t;
      }

      const active = dz > -52 && dz < 62;
      if (active !== ch.active) {
        ch.el.classList.toggle('is-active', active);
        ch.active = active;
      }
      ch.el.style.opacity = opacity.toFixed(3);
      ch.el.style.transform = `translate3d(0, 0, ${tz.toFixed(1)}px)`;
    }

    // Highlight closest waypoint on depth altimeter rail
    waypointBtns.forEach((b, idx) => b.classList.toggle('active', idx === nearestIdx));
  };

  const frame = (now: number) => {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Live FPS readout
    fpsAccum += rawDt;
    fpsFrames++;
    if (fpsAccum >= 0.35) {
      appState.fps = fpsFrames / fpsAccum;
      hudFpsEl.textContent = String(Math.round(appState.fps));
      fpsAccum = 0;
      fpsFrames = 0;
    }

    // Continuous thrust from Space Hyperdrive or keyboard flight
    if (isHyperdrive) {
      targetDepth = Math.min(MAX_DEPTH_M, targetDepth + rawDt * 210);
      lastInputTime = now;
    } else if (keyFlightDir !== 0) {
      targetDepth = Math.max(0, Math.min(MAX_DEPTH_M, targetDepth + keyFlightDir * rawDt * 150));
      lastInputTime = now;
    }

    // Subtle magnetic detent settle onto nearest chamber once wheel rests
    if (!isHyperdrive && keyFlightDir === 0 && now - lastInputTime > 420) {
      let bestStation = STATIONS[0];
      let minD = 9999;
      for (const s of STATIONS) {
        const d = Math.abs(targetDepth - s);
        if (d < minD) {
          minD = d;
          bestStation = s;
        }
      }
      if (minD < 44 && minD > 0.2) {
        targetDepth += (bestStation - targetDepth) * Math.min(1, rawDt * 4.5);
      }
    }

    // Inertial spring camera Z motion
    const prevDepth = currentDepth;
    currentDepth += (targetDepth - currentDepth) * Math.min(1, rawDt * 5.8);
    const instVel = (currentDepth - prevDepth) / Math.max(0.004, rawDt); // meters per second
    const normWarp = Math.max(-2.6, Math.min(2.6, instVel / 160));
    smoothWarpSpeed += (normWarp - smoothWarpSpeed) * Math.min(1, rawDt * 9.0);

    // Smooth camera bank from pointer position
    const targetBankX = (appState.pointer.nx - 0.5) * 2;
    const targetBankY = (appState.pointer.ny - 0.5) * 2;
    bankX += (targetBankX - bankX) * Math.min(1, rawDt * 6.5);
    bankY += (targetBankY - bankY) * Math.min(1, rawDt * 6.5);

    if (appState.shockwave > 0) {
      appState.shockwave = Math.max(0, appState.shockwave - rawDt * 1.15);
    }

    // Update HUD telemetry & dynamic warp reticle
    const depthNorm = currentDepth / MAX_DEPTH_M;
    hudDepthEl.textContent = `${currentDepth.toFixed(1).padStart(5, '0')}m`;
    hudWarpEl.textContent = `${Math.abs(smoothWarpSpeed).toFixed(2)} c`;
    railFill.style.width = `${(depthNorm * 100).toFixed(1)}%`;

    const warpMag = Math.min(1, Math.abs(smoothWarpSpeed));
    warpReticle.style.opacity = (warpMag * 0.72).toFixed(2);
    warpReticle.style.transform = `scale(${(0.85 + warpMag * 1.35).toFixed(2)}) rotate(${(currentDepth * 0.6).toFixed(1)}deg)`;

    // Update Web Audio synth (modulate resonance by warp speed too!)
    appState.gravityHold = warpMag * 0.65;
    const fftBins = audio.update(appState.pointer.nx, Math.max(0, appState.pointer.ny - warpMag * 0.35));

    // Render Fullscreen WebGL2 Z-Tunnel + 5,000 Warp Light Streaks
    world.render(rawDt, {
      cameraZ: currentDepth * 0.1, // 0..100 world units along tunnel
      depthNorm,
      warpSpeed: smoothWarpSpeed,
      bankX,
      bankY,
    });

    // Update True 3D CSS Perspective Chambers
    updateChambers3D();

    // Strictly isolate secondary canvases (±145m) so ZERO heavy WebGL/Canvas engines ever overlap!
    const nearPhotons = Math.abs(currentDepth - 400) < 145;
    photons.setVisible(nearPhotons);
    if (nearPhotons) photons.render(rawDt);

    if (Math.abs(currentDepth - 600) < 145) {
      tesseract.render(rawDt);
      neuralTree.render(rawDt);
    }

    const nearLab = Math.abs(currentDepth - 800) < 145;
    cymatics.setVisible(nearLab);
    if (nearLab) cymatics.render(rawDt, fftBins);

    cursorCtrl.update(rawDt);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrapDepth();
