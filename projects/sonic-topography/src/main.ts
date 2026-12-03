import './styles/main.css';
import { SonicEngine } from './audio/SonicEngine.ts';
import { PRODUCT_STORY } from './content/productStory.ts';
import { TopographyRenderer } from './gl/TopographyRenderer.ts';
import {
  clamp,
  createMat4,
  invertMat4,
  lerp,
  lookAtMat4,
  multiplyMat4,
  perspectiveMat4,
  screenToRay,
} from './math/mat4.ts';
import { ScrollNarrative } from './scroll/ScrollNarrative.ts';
import {
  evaluateBaseTerrain,
  evaluateTotalTerrain,
  TERRAIN_HALF,
  TERRAIN_SIZE,
} from './terrain/TerrainField.ts';
import { WaveSolver } from './terrain/WaveSolver.ts';
import type {
  ChamberPresetId,
  PointerSurfaceState,
  RoomModeState,
  SilkBandId,
} from './types.ts';
import { ChamberOverlay } from './ui/ChamberOverlay.ts';
import { StoryRenderer } from './ui/StoryRenderer.ts';

class AuraOneExperience {
  private glCanvas: HTMLCanvasElement;
  private renderer: TopographyRenderer;
  private waveSolver: WaveSolver;
  private audio: SonicEngine;
  private narrative: ScrollNarrative;
  private story: StoryRenderer;
  private chamberOverlay: ChamberOverlay;

  private roomMode: RoomModeState = 'uncalibrated';
  private roomTurbulence = 1.0;
  private targetRoomTurbulence = 1.0;

  private silkBand: SilkBandId = 'mid';
  private silkBands: [number, number, number] = [0, 1, 0];
  private targetSilkBands: [number, number, number] = [0, 1, 0];

  private chamberPresetId: ChamberPresetId = 'studio';
  private chamberTint: [number, number, number] = [0.22, 0.95, 0.78];
  private targetChamberTint: [number, number, number] = [0.22, 0.95, 0.78];

  // Camera state
  private camYaw = PRODUCT_STORY.acts[0].camera.yaw;
  private camPitch = PRODUCT_STORY.acts[0].camera.pitch;
  private camDist = PRODUCT_STORY.acts[0].camera.dist;
  private camTargetX = PRODUCT_STORY.acts[0].camera.targetX;
  private camTargetY = PRODUCT_STORY.acts[0].camera.targetY;
  private camTargetZ = PRODUCT_STORY.acts[0].camera.targetZ;
  private parallaxX = 0;
  private parallaxY = 0;

  private viewMat = createMat4();
  private projMat = createMat4();
  private viewProjMat = createMat4();
  private invViewProjMat = createMat4();
  private cameraPos: [number, number, number] = [0, 6, 10];

  // Live physics parameters blended per act
  private currentDamping = 0.985;
  private currentTension = 0.30;
  private currentWaveScale = 1.0;
  private currentContourDensity = 22;

  private pointer: PointerSurfaceState = {
    active: false,
    overTerrain: false,
    inChamber: false,
    screenX: 0,
    screenY: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    u: 0.5,
    v: 0.5,
    speed: 0,
    pressing: false,
    charge: 0,
    elevationMeters: 0,
    freqHz: 261.63,
    noteName: 'C4',
  };
  private prevWorldX = 0;
  private prevWorldZ = 0;
  private hasPrevWorld = false;
  private nextZenRippleTime = 1.4;

  private width = window.innerWidth;
  private height = window.innerHeight;
  private startTime = performance.now();
  private lastFrameTime = performance.now();

  constructor() {
    document.title = PRODUCT_STORY.brand.documentTitle;

    this.glCanvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
    const chamberSvg = document.getElementById('chamber-svg') as unknown as SVGSVGElement;
    const navRoot = document.getElementById('top-nav') as HTMLElement;
    const storyRoot = document.getElementById('story-root') as HTMLElement;

    this.waveSolver = new WaveSolver(208);
    this.renderer = new TopographyRenderer(this.glCanvas, this.waveSolver.gridSize);
    this.audio = new SonicEngine();
    this.narrative = new ScrollNarrative();
    this.chamberOverlay = new ChamberOverlay(chamberSvg);

    this.story = new StoryRenderer(navRoot, storyRoot, {
      onNavigateAct: (idx) => this.narrative.scrollToAct(idx),
      onToggleSound: () => this.handleToggleSound(),
      onSelectRoomMode: (mode) => this.handleSelectRoomMode(mode),
      onSelectSilkBand: (band) => this.handleSelectSilkBand(band),
      onSelectChamberPreset: (preset) => this.handleSelectChamberPreset(preset),
    });

    this.chamberOverlay.attachProfileCanvas(this.story.profileCanvasEl);
    this.narrative.attachSections(this.story.sectionEls);

    this.handleResize();
    this.bindEvents();
    this.story.updateSoundState(this.audio.isEnabled(), this.audio.isExplicitlyMuted());

    const ro = new ResizeObserver(() => this.narrative.recomputeLayout());
    ro.observe(storyRoot);

    requestAnimationFrame((t) => this.loop(t));
  }

  private handleResize(): void {
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.renderer.resize(this.width, this.height, 1.5);
    this.chamberOverlay.resize(this.width, this.height);
    this.narrative.recomputeLayout();
  }

  private async handleToggleSound(): Promise<void> {
    await this.audio.toggleEnabled();
    this.story.updateSoundState(this.audio.isEnabled(), this.audio.isExplicitlyMuted());
  }

  private handleSelectRoomMode(mode: RoomModeState): void {
    this.roomMode = mode;
    const cfg = PRODUCT_STORY.roomTopography.states[mode];
    this.targetRoomTurbulence = cfg.waveTurbulence;
    this.story.updateRoomMode(mode);

    if (mode === 'calibrated') {
      // Gentle phase-canceling concentric pulse visualizing calibration lock
      this.waveSolver.addImpulse(0, 0, -0.25, 0.72);
    } else {
      this.waveSolver.addImpulse(-1.6, 1.1, 0.36, 0.34);
      this.waveSolver.addImpulse(1.4, -1.2, -0.32, 0.34);
    }
    this.audio.previewRoomCalibration(mode);
  }

  private handleSelectSilkBand(bandId: SilkBandId): void {
    this.silkBand = bandId;
    const spec = PRODUCT_STORY.silkMembrane.bands.find((b) => b.id === bandId);
    if (!spec) return;
    this.targetSilkBands = [...spec.shaderWeights];
    this.story.updateSilkBand(bandId);

    if (bandId === 'sub') {
      this.waveSolver.addImpulse(0, 0.2, 0.42, 0.92);
    } else if (bandId === 'mid') {
      this.waveSolver.addImpulse(-0.8, 0.0, 0.26, 0.42);
      this.waveSolver.addImpulse(0.8, 0.0, 0.26, 0.42);
    } else {
      this.waveSolver.addImpulse(-1.1, -0.6, 0.18, 0.20);
      this.waveSolver.addImpulse(1.1, 0.6, 0.18, 0.20);
    }
    this.audio.previewSilkBand(bandId);
  }

  private async handleSelectChamberPreset(presetId: ChamberPresetId): Promise<void> {
    this.chamberPresetId = presetId;
    const preset = PRODUCT_STORY.acousticChamber.presets.find((p) => p.id === presetId);
    if (!preset) return;

    this.targetChamberTint = [...preset.tintRgb];
    this.audio.setChamberPreset(presetId);
    this.story.updateChamberPreset(presetId);

    if (!this.audio.isEnabled() && !this.audio.isExplicitlyMuted()) {
      await this.audio.enableFromGesture();
      this.story.updateSoundState(this.audio.isEnabled(), this.audio.isExplicitlyMuted());
    }

    this.waveSolver.addImpulse(0, 0.3, 0.32, 0.44);
    this.audio.triggerStrike(0.5, 0.52, 0.65, 0.72, false);
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.handleResize());

    // Restrained global hover parallax + gentle Xuan-paper ripples in Act 01
    window.addEventListener(
      'pointermove',
      (e) => {
        this.parallaxX = (e.clientX / this.width - 0.5) * 2.0;
        this.parallaxY = (e.clientY / this.height - 0.5) * 2.0;

        if (!this.pointer.inChamber) {
          this.pointer.active = true;
          this.pointer.screenX = e.clientX;
          this.pointer.screenY = e.clientY;
          this.updateTerrainHit(e.clientX, e.clientY);

          if (this.pointer.overTerrain && this.narrative.state.activeActIndex === 0) {
            if (this.hasPrevWorld) {
              const dist = Math.hypot(
                this.pointer.wx - this.prevWorldX,
                this.pointer.wz - this.prevWorldZ
              );
              if (dist > 0.03) {
                const gentleAmp = clamp(dist * 0.24, 0.012, 0.065);
                this.waveSolver.addImpulse(this.pointer.wx, this.pointer.wz, gentleAmp, 0.26);
              }
            }
            this.prevWorldX = this.pointer.wx;
            this.prevWorldZ = this.pointer.wz;
            this.hasPrevWorld = true;
          }
        }
      },
      { passive: true }
    );

    // Interactive Live Acoustic Chamber Arena (Act 04)
    const arena = this.story.chamberArenaEl;

    arena.addEventListener('pointerenter', () => {
      this.pointer.inChamber = true;
      this.hasPrevWorld = false;
    });

    arena.addEventListener('pointerleave', () => {
      this.pointer.inChamber = false;
      this.pointer.pressing = false;
      this.pointer.charge = 0;
      this.pointer.speed = 0;
      this.hasPrevWorld = false;
      this.audio.updateCharge(this.pointer.u, this.pointer.v, 0, false);
      this.audio.updateBow(this.pointer.u, this.pointer.v, 0, 0.5, false, false);
    });

    arena.addEventListener('pointerdown', async (e) => {
      if (e.button !== 0) return;

      if (!this.audio.isEnabled() && !this.audio.isExplicitlyMuted()) {
        await this.audio.enableFromGesture();
        this.story.updateSoundState(this.audio.isEnabled(), this.audio.isExplicitlyMuted());
      }

      arena.setPointerCapture(e.pointerId);
      this.pointer.active = true;
      this.pointer.inChamber = true;
      this.pointer.screenX = e.clientX;
      this.pointer.screenY = e.clientY;
      this.updateTerrainHit(e.clientX, e.clientY);

      if (this.pointer.overTerrain) {
        this.pointer.pressing = true;
        this.pointer.charge = 0.05;
        this.waveSolver.addImpulse(this.pointer.wx, this.pointer.wz, 0.34, 0.36);
        const hNorm = clamp((this.pointer.wy + 0.5) * 0.45, 0, 1);
        const struck = this.audio.triggerStrike(
          this.pointer.u,
          this.pointer.v,
          hNorm,
          0.86,
          false
        );
        this.story.updateChamberTelemetry(struck.note, struck.freq);
      }
    });

    arena.addEventListener('pointermove', (e) => {
      this.pointer.active = true;
      this.pointer.inChamber = true;
      this.pointer.screenX = e.clientX;
      this.pointer.screenY = e.clientY;
      this.updateTerrainHit(e.clientX, e.clientY);

      if (this.pointer.overTerrain) {
        if (this.hasPrevWorld) {
          const dist = Math.hypot(
            this.pointer.wx - this.prevWorldX,
            this.pointer.wz - this.prevWorldZ
          );
          this.pointer.speed = clamp(dist * 7.5, 0, 2.5);
          if (dist > 0.015 && !this.pointer.pressing) {
            const bowAmp = clamp(dist * 0.65, 0.02, 0.22);
            this.waveSolver.addImpulse(this.pointer.wx, this.pointer.wz, bowAmp, 0.26);
          }
        }
        this.prevWorldX = this.pointer.wx;
        this.prevWorldZ = this.pointer.wz;
        this.hasPrevWorld = true;
        this.story.updateChamberTelemetry(this.pointer.noteName, this.pointer.freqHz);
      } else {
        this.pointer.speed *= 0.85;
      }
    });

    const releaseChamber = (e: PointerEvent) => {
      if (this.pointer.pressing && this.pointer.overTerrain) {
        if (this.pointer.charge > 0.16) {
          this.waveSolver.addDetonationRing(
            this.pointer.wx,
            this.pointer.wz,
            this.pointer.charge
          );
          this.audio.releaseDetonation(this.pointer.u, this.pointer.v, this.pointer.charge);
        }
      }
      this.pointer.pressing = false;
      this.pointer.charge = 0;
      this.audio.updateCharge(this.pointer.u, this.pointer.v, 0, false);
      if (arena.hasPointerCapture(e.pointerId)) {
        arena.releasePointerCapture(e.pointerId);
      }
    };

    arena.addEventListener('pointerup', releaseChamber);
    arena.addEventListener('pointercancel', releaseChamber);
  }

  private updateTerrainHit(clientX: number, clientY: number): void {
    const ndcX = (clientX / this.width) * 2.0 - 1.0;
    const ndcY = 1.0 - (clientY / this.height) * 2.0;

    const ray = screenToRay(ndcX, ndcY, this.invViewProjMat);
    const { origin, dir } = ray;

    if (Math.abs(dir[1]) < 1e-4 && origin[1] > 2.8) {
      this.pointer.overTerrain = false;
      return;
    }

    let tMin = 0.5;
    let tMax = 28.0;
    if (Math.abs(dir[1]) > 1e-5) {
      const tTop = (2.6 - origin[1]) / dir[1];
      const tBot = (-1.6 - origin[1]) / dir[1];
      tMin = Math.max(0.5, Math.min(tTop, tBot));
      tMax = Math.min(30.0, Math.max(tTop, tBot));
    }

    if (tMax <= tMin) {
      this.pointer.overTerrain = false;
      return;
    }

    const epochWeights = this.narrative.state.epochWeights;
    const steps = 36;
    const stepSize = (tMax - tMin) / steps;
    let prevT = tMin;
    let hitT = -1;

    for (let i = 0; i <= steps; i++) {
      const t = tMin + i * stepSize;
      const rx = origin[0] + dir[0] * t;
      const ry = origin[1] + dir[1] * t;
      const rz = origin[2] + dir[2] * t;
      if (Math.abs(rx) <= TERRAIN_HALF && Math.abs(rz) <= TERRAIN_HALF) {
        const surfY =
          evaluateBaseTerrain(rx, rz, epochWeights) + this.waveSolver.sampleHeight(rx, rz);
        if (ry <= surfY) {
          hitT = t;
          break;
        }
      }
      prevT = t;
    }

    if (hitT < 0) {
      this.pointer.overTerrain = false;
      return;
    }

    let lo = prevT;
    let hi = hitT;
    for (let k = 0; k < 6; k++) {
      const mid = 0.5 * (lo + hi);
      const rx = origin[0] + dir[0] * mid;
      const ry = origin[1] + dir[1] * mid;
      const rz = origin[2] + dir[2] * mid;
      const surfY =
        evaluateBaseTerrain(rx, rz, epochWeights) + this.waveSolver.sampleHeight(rx, rz);
      if (ry <= surfY) hi = mid;
      else lo = mid;
    }

    const finalT = 0.5 * (lo + hi);
    const wx = origin[0] + dir[0] * finalT;
    const wz = origin[2] + dir[2] * finalT;
    if (Math.abs(wx) > TERRAIN_HALF || Math.abs(wz) > TERRAIN_HALF) {
      this.pointer.overTerrain = false;
      return;
    }

    const wy =
      evaluateBaseTerrain(wx, wz, epochWeights) + this.waveSolver.sampleHeight(wx, wz);

    this.pointer.overTerrain = true;
    this.pointer.wx = wx;
    this.pointer.wy = wy;
    this.pointer.wz = wz;
    this.pointer.u = clamp((wx + TERRAIN_HALF) / TERRAIN_SIZE, 0, 1);
    this.pointer.v = clamp((wz + TERRAIN_HALF) / TERRAIN_SIZE, 0, 1);
    this.pointer.elevationMeters = Math.round((wy + 0.5) * 420);

    const pitch = this.audio.resolvePitch(this.pointer.u, this.pointer.v);
    this.pointer.freqHz = pitch.freq;
    this.pointer.noteName = pitch.note;
  }

  private loop(nowMs: number): void {
    const dt = clamp((nowMs - this.lastFrameTime) * 0.001, 0.001, 0.05);
    this.lastFrameTime = nowMs;
    const timeSec = (nowMs - this.startTime) * 0.001;

    // 1) Scroll-driven narrative interpolation across 5 Acts
    const nf = this.narrative.tick(dt);
    this.story.updateNavProgress(nf.activeActIndex, nf.pageScrollNorm);
    this.audio.setEpochWeights(nf.epochWeights);

    // 2) Smooth interactive state vectors (Room turbulence, Silk 3-band, Chamber tint)
    const stateLerp = 1.0 - Math.exp(-dt * 7.5);
    this.roomTurbulence = lerp(this.roomTurbulence, this.targetRoomTurbulence, stateLerp);
    for (let i = 0; i < 3; i++) {
      this.silkBands[i] = lerp(this.silkBands[i], this.targetSilkBands[i], stateLerp);
      this.chamberTint[i] = lerp(this.chamberTint[i], this.targetChamberTint[i], stateLerp);
    }

    // 3) Blend physical wave parameters smoothly across active act & sub-states
    const roomCfg = PRODUCT_STORY.roomTopography.states[this.roomMode];
    const silkCfg =
      PRODUCT_STORY.silkMembrane.bands.find((b) => b.id === this.silkBand) ??
      PRODUCT_STORY.silkMembrane.bands[1];
    const chamberCfg =
      PRODUCT_STORY.acousticChamber.presets.find((p) => p.id === this.chamberPresetId) ??
      PRODUCT_STORY.acousticChamber.presets[0];

    const ew = nf.epochWeights;
    const targetDamping =
      ew[0] * 0.986 +
      ew[1] * roomCfg.damping +
      ew[2] * silkCfg.damping +
      ew[3] * chamberCfg.damping;
    const targetTension =
      ew[0] * 0.24 +
      ew[1] * roomCfg.tension +
      ew[2] * silkCfg.tension +
      ew[3] * chamberCfg.tension;
    const targetWaveScale =
      ew[0] * 0.85 + ew[1] * 1.05 + ew[2] * silkCfg.waveScale + ew[3] * 1.05;
    const targetContourDensity = lerp(
      nf.contourDensity,
      silkCfg.contourDensity,
      clamp(ew[2], 0, 1)
    );

    this.currentDamping = lerp(this.currentDamping, targetDamping, stateLerp);
    this.currentTension = lerp(this.currentTension, targetTension, stateLerp);
    this.currentWaveScale = lerp(this.currentWaveScale, targetWaveScale, stateLerp);
    this.currentContourDensity = lerp(this.currentContourDensity, targetContourDensity, stateLerp);

    // 4) Smooth Camera Framing + Subtle Hover Parallax
    const camLerp = 1.0 - Math.exp(-dt * 7.0);
    const responsiveXScale = this.width < 960 ? 0.22 : 1.0;
    const pYaw = this.parallaxX * 0.036;
    const pPitch = this.parallaxY * 0.024;

    this.camYaw = lerp(this.camYaw, nf.camera.yaw + pYaw, camLerp);
    this.camPitch = lerp(this.camPitch, clamp(nf.camera.pitch + pPitch, 0.24, 1.38), camLerp);
    this.camDist = lerp(this.camDist, nf.camera.dist, camLerp);
    this.camTargetX = lerp(this.camTargetX, nf.camera.targetX * responsiveXScale, camLerp);
    this.camTargetY = lerp(this.camTargetY, nf.camera.targetY, camLerp);
    this.camTargetZ = lerp(this.camTargetZ, nf.camera.targetZ, camLerp);

    const cosP = Math.cos(this.camPitch);
    this.cameraPos[0] = this.camTargetX + Math.sin(this.camYaw) * cosP * this.camDist;
    this.cameraPos[1] = this.camTargetY + Math.sin(this.camPitch) * this.camDist + 0.26;
    this.cameraPos[2] = this.camTargetZ + Math.cos(this.camYaw) * cosP * this.camDist;

    perspectiveMat4(this.projMat, (42 * Math.PI) / 180, this.width / this.height, 0.2, 65.0);
    lookAtMat4(
      this.viewMat,
      this.cameraPos,
      [this.camTargetX, this.camTargetY, this.camTargetZ],
      [0, 1, 0]
    );
    multiplyMat4(this.viewProjMat, this.projMat, this.viewMat);
    invertMat4(this.invViewProjMat, this.viewProjMat);

    // 5) Audio Telemetry & Live Chamber Controls
    const audioTel = this.audio.sampleTelemetry();

    if (this.pointer.inChamber && this.pointer.pressing && this.pointer.overTerrain) {
      this.pointer.charge = clamp(this.pointer.charge + dt * 0.72, 0, 1);
      this.waveSolver.addImpulse(
        this.pointer.wx,
        this.pointer.wz,
        -0.052 * (0.4 + this.pointer.charge),
        lerp(0.32, 0.56, this.pointer.charge)
      );
      this.audio.updateCharge(this.pointer.u, this.pointer.v, this.pointer.charge, true);
    }

    const hNorm = clamp((this.pointer.wy + 0.5) * 0.45, 0, 1);
    this.audio.updateBow(
      this.pointer.u,
      this.pointer.v,
      this.pointer.speed,
      hNorm,
      this.pointer.inChamber && this.pointer.overTerrain,
      this.pointer.pressing
    );
    this.pointer.speed *= 0.86;

    // 6) Act-Specific Autonomous Acoustic Field Excitation
    // Act 01: Quiet serene Xuan dewdrop breath
    if (ew[0] > 0.25 && timeSec >= this.nextZenRippleTime) {
      this.nextZenRippleTime = timeSec + 2.8 + Math.random() * 1.4;
      const rx = (Math.random() * 2 - 1) * 2.4;
      const rz = (Math.random() * 2 - 1) * 2.2;
      this.waveSolver.addImpulse(rx, rz, 0.095, 0.36);
    }

    // Act 02: Standing-Wave Chaos vs Active Calibration
    this.waveSolver.applyRoomAcousticsField(dt, timeSec, this.roomTurbulence, ew[1]);

    // Act 03: Three-Band Silk Diaphragm Modal Excitation
    this.waveSolver.applySilkBandField(dt, timeSec, this.silkBands, ew[2]);

    // Step 2D wave PDE
    this.waveSolver.setParams(this.currentDamping, this.currentTension, this.currentWaveScale);
    this.waveSolver.step(dt, audioTel.bands[0], audioTel.bands[3]);

    if (this.pointer.active && this.pointer.overTerrain) {
      this.pointer.wy = evaluateTotalTerrain(
        this.pointer.wx,
        this.pointer.wz,
        ew,
        this.waveSolver.sampleHeight(this.pointer.wx, this.pointer.wz),
        timeSec,
        audioTel.bands
      );
    }

    // 7) Render WebGL2 Scene & Chamber HUD
    this.renderer.render({
      timeSec,
      viewProj: this.viewProjMat,
      cameraPos: this.cameraPos,
      epochWeights: ew,
      audioBands: audioTel.bands,
      silkBands: this.silkBands,
      chamberTint: this.chamberTint,
      roomTurbulence: this.roomTurbulence,
      act5Dim: nf.act5Dim,
      contourDensity: this.currentContourDensity,
      cursorWorldX: this.pointer.wx,
      cursorWorldZ: this.pointer.wz,
      cursorActive: this.pointer.inChamber && this.pointer.overTerrain ? 1.0 : 0.0,
      cursorCharge: this.pointer.pressing ? this.pointer.charge : 0.0,
      simGridSize: this.waveSolver.gridSize,
      simData: this.waveSolver.gpuData,
    });

    this.chamberOverlay.update(
      this.pointer,
      ew,
      this.waveSolver,
      audioTel,
      this.chamberTint,
      ew[3]
    );

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new AuraOneExperience();
});
