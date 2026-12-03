import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Lang } from '../i18n';
import { createCameraRig, LOGO_CENTER_Y, LOGO_SPAN_W } from './CameraRig';
import { createIntroTypography, IntroTypographyController, TextSoundState } from './IntroTypography';
import { CHIP_CONSTS, createMoEChipField, MoEChipField } from './MoEChipField';
import {
  COMPOSE_CODE_LINES,
  createBouncingBallRig,
  createCometWeaver,
  createDissolveParticles,
  createPointerSparks,
  createPosterLayers,
  createPosterOrchestrator,
  FILM_POST_SHADER,
  LAYER_NAMES,
} from './PosterLayersEngine';
import { createSurfaceAtlasTexture, createSunTexture, POSTER_W } from './ProceduralTextures';
import {
  BOUNCE_TIMING,
  createStyleWriter,
  ease,
  getPromptSpec,
  invLerp,
  lerp,
  pulseWindow,
  RAIL_CHAPTERS,
  TIMELINE,
} from './timeline';

const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(17.5));

export interface LogoDockTransform {
  rect: { x: number; y: number; w: number; h: number };
  kp: number;
  ks: number;
}

export interface FrameSnapshot {
  pageT: number;
  ready: boolean;
  textSound: TextSoundState;
}

export interface OpeningStageOptions {
  hudHost: HTMLElement;
  locale: Lang;
  debugT: number | null;
  getProgress: () => number;
  scrollToFraction: (frac: number) => void;
  onFrame: (snap: FrameSnapshot) => void;
  logoAt: (pageT: number) => LogoDockTransform | null;
}

export interface OpeningStageController {
  setPaused: (paused: boolean) => void;
  jump: () => void;
  retype: (delaySec?: number) => void;
  touch: {
    move: (x: number, y: number) => void;
    down: (x: number, y: number) => void;
    leave: () => void;
  };
  readonly pageT: number;
  destroy: () => void;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch] || ch));
}

function highlightCode(line: string): string {
  return escapeHtml(line)
    .replace(/"[^"]*"/g, (m) => `<span class="s">${m}</span>`)
    .replace(/^(const ball = )?mh\./, (_, p) => (p ? '<span class="k">const</span> ball = ' : '') + '<span class="k">mh</span>.');
}

export function mountOpeningStage(
  stageHost: HTMLElement,
  opts: OpeningStageOptions
): OpeningStageController {
  const { hudHost, locale, debugT, getProgress, scrollToFraction, onFrame, logoAt } = opts;

  stageHost.classList.add('mh-opening');
  stageHost.innerHTML = `<canvas id="gl"></canvas><section id="intro" aria-hidden="true"><div class="intro-stage" id="introStage"></div></section><div id="labels" aria-hidden="true"></div>`;
  hudHost.classList.add('mh-opening-hud');
  hudHost.innerHTML = `<nav id="rail" aria-label="chapters"></nav><div id="status" aria-hidden="true"></div>`;

  const setStyle = createStyleWriter();
  const q = <T extends HTMLElement>(id: string) =>
    (stageHost.querySelector(`#${id}`) || hudHost.querySelector(`#${id}`)) as T;

  const glCanvas = q<HTMLCanvasElement>('gl');
  const introEl = q<HTMLElement>('intro');
  const introStageEl = q<HTMLElement>('introStage');
  const labelsEl = q<HTMLElement>('labels');
  const railEl = q<HTMLElement>('rail');
  const statusEl = q<HTMLElement>('status');

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const measureSize = () => ({
    w: stageHost.clientWidth || window.innerWidth,
    h: stageHost.clientHeight || window.innerHeight,
  });
  let { w: W, h: H } = measureSize();
  let alive = true;

  // 1. Typography Choreographer (Stages 01–04)
  const spec = getPromptSpec(locale);
  const typo: IntroTypographyController = createIntroTypography(introEl, introStageEl, spec);
  typo.layout(W, H);

  // 2. Live Code Terminal (Stages 06–08)
  const codeAside = document.createElement('aside');
  codeAside.className = 'opening-code';
  codeAside.setAttribute('aria-hidden', 'true');
  codeAside.innerHTML = `<div class="code-head"><span class="dot"></span>agent ▸ compose.ts</div><ol></ol>`;
  stageHost.appendChild(codeAside);
  const codeOl = codeAside.querySelector('ol')!;
  const codeLiEls = COMPOSE_CODE_LINES.map(() => codeOl.appendChild(document.createElement('li')));
  const codeLens = COMPOSE_CODE_LINES.map(() => -1);
  let codeTimes = COMPOSE_CODE_LINES.map((_, i) => 40 + i * 2);
  let activeCodeLine = -1;

  const syncCodeTimes = (layerFirst: Record<number, number>) => {
    codeTimes = [
      layerFirst[0] ?? 40.6,
      layerFirst[1] ?? 41.0,
      layerFirst[2] ?? 42.3,
      layerFirst[3] ?? 43.2,
      BOUNCE_TIMING.form[0] + 2.4,
      BOUNCE_TIMING.r1[0],
      BOUNCE_TIMING.r2[0],
      BOUNCE_TIMING.r3[0],
      BOUNCE_TIMING.grow[0],
      layerFirst[8] ?? 57.6,
      layerFirst[9] ?? 60.6,
      63.2,
    ].map((x) => x - 1.2);
  };

  const updateCodeBox = (t: number) => {
    const op = pulseWindow(t, ...TIMELINE.code);
    setStyle(codeAside, 'opacity', op);
    if (op <= 0) return;
    let latest = -1;
    for (let i = 0; i < COMPOSE_CODE_LINES.length; i++) {
      const line = COMPOSE_CODE_LINES[i];
      const n = Math.floor(invLerp(t, codeTimes[i], codeTimes[i] + 1.3) * line.length);
      if (n > 0) latest = i;
      if (n !== codeLens[i]) {
        codeLens[i] = n;
        codeLiEls[i].innerHTML = n >= line.length ? highlightCode(line) : escapeHtml(line.slice(0, n));
      }
    }
    if (latest !== activeCodeLine) {
      if (activeCodeLine >= 0) codeLiEls[activeCodeLine]?.classList.remove('on');
      if (latest >= 0) codeLiEls[latest]?.classList.add('on');
      activeCodeLine = latest;
    }
  };

  // 3. 3D Projected Layer Callout Labels (— L00 plate.bg .. — L09 type.overlay)
  labelsEl.classList.add('opening-labels');
  const labelEls = LAYER_NAMES.map((name, idx) => {
    const div = document.createElement('div');
    div.className = 'lbl';
    const b = document.createElement('b');
    b.textContent = 'L' + String(idx).padStart(2, '0');
    div.append(b, name);
    labelsEl.appendChild(div);
    return div;
  });

  // 4. Right-Hand 9-Stage Interactive Rail
  const railBtns = RAIL_CHAPTERS.map((ch) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.innerHTML = `<span>${ch.num} ${ch.name}</span><i></i>`;
    btn.addEventListener('click', () => scrollToFraction((ch.t + 0.6) / TIMELINE.end));
    railEl.appendChild(btn);
    return btn;
  });

  // 5. Three.js Renderer + EffectComposer (RenderPass + UnrealBloomPass + Film Post Pass)
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x08090b, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#08090b');

  const camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 300);
  const pointerSparks = createPointerSparks();
  camera.add(pointerSparks.group);
  scene.add(camera);

  const isWebGL2 = renderer.capabilities.isWebGL2;
  const rt = new THREE.WebGLRenderTarget(W * dpr, H * dpr, {
    type: THREE.HalfFloatType,
    samples: isWebGL2 ? (dpr > 1.5 ? 2 : 4) : 0,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(dpr);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.8, 0.45, 0.32);
  composer.addPass(bloomPass);

  const filmPass = new ShaderPass(FILM_POST_SHADER);
  filmPass.uniforms.uRes.value.set(W * dpr, H * dpr);
  composer.addPass(filmPass);

  const camRig = createCameraRig(camera);

  // 6. Procedural Textures + Poster Layers + MoE Silicon Die + Comet Weaver + Bouncing Ball + Dissolve Particles
  const surfTex = createSurfaceAtlasTexture();
  const sunTex = createSunTexture();
  const poster = createPosterLayers({ surfaces: surfTex, sun: sunTex });
  scene.add(poster.root);

  const dissolveParticles = createDissolveParticles(9600);
  scene.add(dissolveParticles.object);

  const ballRig = createBouncingBallRig();
  scene.add(ballRig.group);

  let chip: MoEChipField = createMoEChipField(camera.aspect);
  scene.add(chip.group);

  let weaver = createCometWeaver(poster.zUniform, chip);
  scene.add(weaver.object);
  ballRig.bindWeave(weaver.uniforms);
  syncCodeTimes(weaver.layerFirst);

  let expertActivation = Array<number>(chip.NCELL).fill(0);
  let expertLightMap: Record<number, number> = {};

  const rebuildDissolvePaths = () => {
    const depthSpan = camRig.promptDepth * TAN_HALF_FOV;
    const arrivals = dissolveParticles.build(
      typo.vecRects(),
      (sx, sy) =>
        new THREE.Vector3(
          ((sx - W / 2) / (H / 2)) * depthSpan,
          -((sy - H / 2) / (H / 2)) * depthSpan,
          CHIP_CONSTS.GZ
        ),
      (rand, rect) => {
        const [a, b] = chip.routeOf(rect.ti);
        const cell = rand() < 0.62 ? a : b;
        return { p: chip.expertPoint(cell, rand), e: cell };
      }
    );
    const [baseT, stepT] = TIMELINE.expertLight;
    expertLightMap = Object.fromEntries(
      Object.entries(arrivals)
        .sort((a, b) => a[1] - b[1] || Number(a[0]) - Number(b[0]))
        .map(([cell], idx) => [Number(cell), baseT + idx * stepT])
    );
  };

  const rebuildChipForAspect = () => {
    scene.remove(chip.group);
    scene.remove(weaver.object);
    chip.dispose();
    weaver.dispose();
    chip = createMoEChipField(camera.aspect);
    scene.add(chip.group);
    weaver = createCometWeaver(poster.zUniform, chip);
    scene.add(weaver.object);
    ballRig.bindWeave(weaver.uniforms);
    expertActivation = Array<number>(chip.NCELL).fill(0);
    syncCodeTimes(weaver.layerFirst);
  };

  rebuildDissolvePaths();

  const handleResize = () => {
    const sz = measureSize();
    W = sz.w;
    H = sz.h;
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    filmPass.uniforms.uRes.value.set(W * dpr, H * dpr);
    typo.layout(W, H);
    if (chip.portrait !== camera.aspect < 1) rebuildChipForAspect();
    camRig.resize();
    rebuildDissolvePaths();
  };

  let resizeTimer = 0;
  const onResizeDebounced = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(handleResize, 120);
  };
  window.addEventListener('resize', onResizeDebounced);

  // 7. Animation Loop
  const clock = new THREE.Clock();
  const posterOrch = createPosterOrchestrator();
  const projVec = new THREE.Vector3();
  const projectPt = (x: number, y: number, z: number) => {
    projVec.set(x, y, z).project(camera);
    return { x: (projVec.x * 0.5 + 0.5) * W, y: (-projVec.y * 0.5 + 0.5) * H, behind: projVec.z > 1 };
  };

  let curT = debugT ?? 0;
  let prevT = curT;
  let snapImmediate = true;
  let paused = false;
  let activeRailIdx = -1;
  let rafId = 0;

  const updateHud = (t: number) => {
    let idx = 0;
    for (let i = 0; i < RAIL_CHAPTERS.length; i++) {
      if (t >= RAIL_CHAPTERS[i].t) idx = i;
    }
    if (idx !== activeRailIdx) {
      activeRailIdx = idx;
      railBtns.forEach((btn, i) => btn.classList.toggle('on', i === idx));
    }
    const hudVis = 1 - invLerp(t, 74.5, 76.5);
    setStyle(hudHost, 'opacity', hudVis);
    setStyle(hudHost, 'visibility', hudVis > 0 ? '' : 'hidden');
    if (hudVis <= 0) return;

    const tokN = Math.round(invLerp(t, ...TIMELINE.tokens) * typo.tokenCount);
    const expN = Math.round(invLerp(t, 25, 31) * chip.active.length);
    const layN = Math.round(invLerp(t, 41, 63) * 10);
    const txt = `tokens ${String(tokN).padStart(2, '0')} · d_model 4096\nexperts ${expN}/${chip.NCELL} · top-2\nlayers ${String(layN).padStart(2, '0')}/10 · frame ${String(Math.floor(t * 2.4)).padStart(3, '0')}`;
    if (statusEl.textContent !== txt) statusEl.textContent = txt;
  };

  const frameSnap: FrameSnapshot = {
    pageT: 0,
    ready: true,
    textSound: typo.textSound,
  };

  const tick = () => {
    if (!alive) return;
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (document.hidden) return;
    const elapsed = clock.elapsedTime;

    const targetT = debugT ?? getProgress() * TIMELINE.end;
    const smoothStep = (targetT - curT) * (1 - Math.exp(-dt * 5.5));
    const maxStep = 12 * dt;
    curT = snapImmediate ? targetT : curT + Math.max(-maxStep * 2, Math.min(maxStep, smoothStep));
    if (Math.abs(targetT - curT) < 1e-4) curT = targetT;

    const vel = !snapImmediate && dt > 0 ? Math.abs(curT - prevT) / dt : 0;
    prevT = curT;
    posterOrch.state.still = vel > 0.25 || snapImmediate ? 0 : posterOrch.state.still + dt;
    const t = curT;

    frameSnap.pageT = curT;
    if (paused) {
      onFrame(frameSnap);
      return;
    }

    typo.update(t, elapsed);
    updateHud(curT);
    snapImmediate = false;

    camRig.at(Math.min(t, 80), elapsed);

    // MoE Silicon Die Field visibility & activation
    const chipOp = invLerp(t, 22.4, 24.6) * (1 - 0.6 * invLerp(t, 41, 45)) * (1 - invLerp(t, 57, 63));
    chip.group.visible = chipOp > 0.001;
    chip.shared.uOpacity.value = chipOp;
    chip.shared.uReveal.value = ease.inOut2(invLerp(t, ...TIMELINE.fieldReveal));
    for (let i = 0; i < expertActivation.length; i++) {
      const litAt = expertLightMap[i];
      expertActivation[i] = litAt == null ? 0 : ease.out3(invLerp(t, litAt - 0.1, litAt + 0.7));
    }
    const wakeAmt = pulseWindow(t, ...TIMELINE.expertWake);
    chip.update(dt, elapsed, chip.group.visible, expertActivation, wakeAmt);

    // 9,600 Dissolve Particles (Stage 04 -> Stage 05)
    dissolveParticles.object.visible = t > TIMELINE.dissolve[0] - 0.3 && t < 33;
    dissolveParticles.uniforms.uT.value = t;
    dissolveParticles.uniforms.uTime.value = elapsed;
    dissolveParticles.uniforms.uPx.value = (H / 900) * dpr * (camRig.promptDepth / 10);

    // Stage 09 Logo Shift & Navbar Docking!
    const dock = logoAt(curT);
    if (dock && (dock.kp > 0 || dock.ks > 0)) {
      const r = dock.rect;
      const pxPerUnit = H / (2 * camera.position.z * TAN_HALF_FOV);
      const targetScale = r.w / (LOGO_SPAN_W * pxPerUnit);
      const wx = camera.position.x + (r.x + r.w / 2 - W / 2) / pxPerUnit;
      const wy = camRig.lookTarget.y - (r.y + r.h / 2 - H / 2) / pxPerUnit;
      const sc = lerp(1, targetScale, dock.ks);
      for (const mesh of poster.logoMeshes) {
        mesh.position.set(wx * dock.kp, lerp(LOGO_CENTER_Y, wy, dock.kp) - LOGO_CENTER_Y * sc, 0);
        mesh.scale.setScalar(sc);
      }
    } else {
      for (const mesh of poster.logoMeshes) {
        mesh.position.set(0, 0, 0);
        mesh.scale.setScalar(1);
      }
    }

    // 10-Layer Brutalist Poster + Comet Weaver + Bouncing Ball
    posterOrch.update(t, elapsed, camera, poster, weaver, ballRig);

    // 3D Projected Layer Labels (L00..L09)
    const lblWin = pulseWindow(t, 41.5, 44, 62, 65);
    labelEls.forEach((el, idx) => {
      const op = lblWin * invLerp(t, posterOrch.revStart[idx] - 1.2, posterOrch.revStart[idx] + 0.3);
      if (op < 0.01) {
        setStyle(el, 'opacity', 0);
        return;
      }
      const p = projectPt(POSTER_W / 2, 2.65 - idx * 0.5, posterOrch.state.z[idx]);
      setStyle(el, 'opacity', p.behind ? 0 : op);
      setStyle(el, 'transform', `translate3d(${(p.x + 10).toFixed(1)}px,${(p.y - 8).toFixed(1)}px,0)`);
    });

    // Dynamic Bloom + Film Grain
    const chipBloom = pulseWindow(t, 22, 27, 41, 46);
    const bounceBloom = 0.3 * pulseWindow(t, 47, 49.5, 59, 61.5);
    const logoPulse = 0.82 + 0.18 * Math.sin(elapsed * 1.1);
    bloomPass.strength = lerp(0.22 + 0.43 * chipBloom + bounceBloom, 0.3 * logoPulse, posterOrch.state.logo);
    bloomPass.threshold = lerp(lerp(0.82, 0.42, chipBloom), 0.86, posterOrch.state.logo);
    bloomPass.enabled = bloomPass.strength > 0.01;
    filmPass.uniforms.uTime.value = elapsed;

    updateCodeBox(t);
    pointerSparks.update(dt, camera, W, H, dpr);
    onFrame(frameSnap);
    composer.render(dt);
  };

  rafId = requestAnimationFrame(tick);

  return {
    setPaused(p: boolean) {
      paused = p;
    },
    jump() {
      snapImmediate = true;
    },
    retype(delay = 0.35) {
      typo.retype(delay, clock.elapsedTime);
    },
    touch: pointerSparks.input,
    get pageT() {
      return curT;
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResizeDebounced);
      window.clearTimeout(resizeTimer);
      typo.destroy();
      pointerSparks.dispose();
      chip.dispose();
      weaver.dispose();
      poster.dispose();
      ballRig.dispose();
      dissolveParticles.dispose();
      surfTex.dispose();
      sunTex.dispose();
      bloomPass.dispose();
      composer.dispose();
      rt.dispose();
      renderer.dispose();
      stageHost.innerHTML = '';
      hudHost.innerHTML = '';
      stageHost.classList.remove('mh-opening');
      hudHost.classList.remove('mh-opening-hud');
    },
  };
}
