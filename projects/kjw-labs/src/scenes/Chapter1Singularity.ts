import * as THREE from 'three';
import { FXScene, FrameContext } from '../engine/FXScene';
import {
  createBackdropMaterial,
  createDashedLightArc,
  createHexBevelFrameGeometry,
  createHexOpticalTunnel,
  createHexPrismGlassMaterial,
  createPhotonCrystal,
  createPrismEdgeMesh,
} from './geometryHelpers';

/**
 * Chapter 1 (index 0): 01 // INCIDENCE — Beveled Hollow Hexagonal Optical Chamber (360vh)
 *
 * Architectural Hero (echoed symmetrically in Chapter 6 — 06 // COHERENCE):
 * - Hollow 6-sector mitered crystal bevel frame (frosted emerald-teal -> sapphire -> amethyst)
 * - Deep receding 5-level concentric hexagonal optical tunnel + 6 radial dashed vanishing rails
 * - Glowing faceted diamond Photon Crystal gliding along a sweeping curved dashed light trajectory
 * - Real 2-Pass Optical Refraction across the 6 crystal bevel walls
 * - Smooth forward zoom into the hexagonal aperture handing off continuously into Chapter 2
 */
export class Chapter1Singularity extends FXScene {
  private readonly bgScene = new THREE.Scene();
  private readonly refractionRT: THREE.WebGLRenderTarget;

  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly lightVeilMat: THREE.ShaderMaterial;

  private readonly hexGroup = new THREE.Group();
  private readonly hexGlassMat: THREE.ShaderMaterial;
  private readonly photon: { group: THREE.Group; mat: THREE.ShaderMaterial };
  private readonly primaryArc: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; curve: THREE.CatmullRomCurve3 };
  private readonly secondaryArc: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; curve: THREE.CatmullRomCurve3 };
  private readonly orbitDotA: THREE.Mesh;
  private readonly orbitDotB: THREE.Mesh;

  constructor() {
    super(34, 0.1, 140);
    this.accentColor.set('#50e3c2');
    this.camera.position.set(0, 0, 10.6);

    this.refractionRT = new THREE.WebGLRenderTarget(1024, 576, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    // --- PASS 1: Architectural Optical Darkroom + Volumetric Incident Light Veil + Grid ---
    this.backdropMat = createBackdropMaterial('#061529', '#02050b', '#3cb8d4');
    this.backdropMat.uniforms.uGlowPos.value.set(0.62, 0.56);
    this.backdropMat.uniforms.uIntensity.value = 0.24;
    const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(70, 44), this.backdropMat);
    bgPlane.position.set(0, 0, -24);
    this.bgScene.add(bgPlane);

    // Subtle architectural darkroom perspective vertical & horizon hairlines (like optical bench planes)
    const gridVerts = [
      -14, -2.5, -6, 14, -2.5, -6,
      1.8, -10, -8, 1.8, 10, -8,
      -5.4, -10, -10, -5.4, 10, -10,
    ];
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
    const gridLines = new THREE.LineSegments(
      gridGeo,
      new THREE.LineBasicMaterial({
        color: '#4ea8de',
        transparent: true,
        opacity: 0.1,
        blending: THREE.AdditiveBlending,
      })
    );
    this.bgScene.add(gridLines);

    // Soft Volumetric Incident Light Shaft sweeping diagonally behind & through the Hexagonal Chamber
    this.lightVeilMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uIntensity;
        void main() {
          vec2 p = vUv - 0.5;
          // Soft diagonal emerald-cyan -> sapphire-violet volumetric optical beam crossing behind hex
          float rotY = p.y * 0.86 - p.x * 0.5;
          float beam = exp(-pow(rotY / 0.14, 2.0));
          float softHalo = exp(-pow(rotY / 0.36, 2.0)) * 0.35;
          float fadeX = smoothstep(0.5, 0.08, abs(p.x));
          vec3 col = mix(vec3(0.28, 0.92, 0.78), vec3(0.46, 0.42, 0.96), smoothstep(-0.35, 0.38, p.x));
          float pulse = 0.88 + 0.12 * sin(uTime * 0.9 + p.x * 6.0);
          float a = (beam * 0.32 + softHalo * 0.25) * fadeX * pulse * uIntensity;
          gl_FragColor = vec4(col * a * 1.4, a);
        }
      `,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lightVeil = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), this.lightVeilMat);
    lightVeil.position.set(0, 0, -4.5);
    this.bgScene.add(lightVeil);

    // Sweeping Curved Dashed Photonic Light Trajectory piercing right through the Hexagonal Chamber!
    this.primaryArc = createDashedLightArc(
      [
        new THREE.Vector3(-8.8, -3.4, -1.2),
        new THREE.Vector3(-3.4, -1.65, -0.35),
        new THREE.Vector3(-0.35, -0.32, 0.15), // passes right through the glowing Photon Crystal!
        new THREE.Vector3(2.4, 1.55, -0.25),
        new THREE.Vector3(7.6, 4.4, -1.4),
      ],
      { radius: 0.017, colorA: '#38e8ff', colorB: '#7a6bff', speed: 1.5 }
    );
    this.bgScene.add(this.primaryArc.mesh);

    // Subtle secondary delicate counter-trajectory curving gently behind the chamber
    this.secondaryArc = createDashedLightArc(
      [
        new THREE.Vector3(-7.4, 2.8, -4.0),
        new THREE.Vector3(-1.8, 1.1, -2.8),
        new THREE.Vector3(2.6, -1.2, -3.2),
        new THREE.Vector3(8.4, -3.2, -4.8),
      ],
      { radius: 0.01, colorA: '#50e3c2', colorB: '#4a8fe7', speed: 0.95 }
    );
    this.secondaryArc.mat.uniforms.uOpacity.value = 0.32;
    this.bgScene.add(this.secondaryArc.mesh);

    // --- PASS 2: Foreground Beveled Hollow Hexagonal Optical Prism Chamber ---
    const frameGeo = createHexBevelFrameGeometry(2.26, 1.62, 0.96);
    this.hexGlassMat = createHexPrismGlassMaterial({
      paletteMode: 'incidence',
      refraction: 0.068,
      dispersion: 0.38,
      opacity: 0.96,
    });
    this.hexGlassMat.uniforms.uHasBg.value = 1.0;

    const hexFrameMesh = new THREE.Mesh(frameGeo, this.hexGlassMat);
    const hexEdges = createPrismEdgeMesh(frameGeo, '#a8f4ee', 0.45);

    // Deep receding concentric hexagonal optical tunnel inside the hollow opening
    const tunnel = createHexOpticalTunnel({
      innerR: 1.61,
      depth: 2.75,
      lineColor: '#69c8f5',
      coreColor: '#50e3c2',
    });

    // Glowing Faceted Diamond Photon Crystal hovering inside the chamber along the light trajectory
    this.photon = createPhotonCrystal();
    this.photon.group.position.set(-0.32, -0.28, -0.15);

    // Two crisp luminous white calibration dots (bottom inner hex + outer horizon)
    const dotGeo = new THREE.SphereGeometry(0.052, 16, 16);
    const dotMat = new THREE.MeshBasicMaterial({ color: '#eefaff' });
    this.orbitDotA = new THREE.Mesh(dotGeo, dotMat);
    this.orbitDotA.position.set(-0.14, -1.26, 0.25);

    this.orbitDotB = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), dotMat);
    this.orbitDotB.position.set(3.25, 0.45, -1.0);
    this.bgScene.add(this.orbitDotB);

    this.hexGroup.add(tunnel, hexFrameMesh, hexEdges, this.photon.group, this.orbitDotA);
    this.hexGroup.position.set(0, 0.05, 0.3);
    this.scene.add(this.hexGroup);
  }

  public override resize(width: number, height: number): void {
    super.resize(width, height);
    this.refractionRT.setSize(Math.max(2, width), Math.max(2, height));
    this.hexGlassMat.uniforms.uResolution.value.set(width, height);
  }

  public update(ctx: FrameContext): void {
    const t = ctx.time;
    const p = ctx.chapterProgress;
    // Accelerating "Dive IN" curve into the hexagonal optical tunnel
    const dive = THREE.MathUtils.smoothstep(p, 0.18, 1.0);
    const diveEase = dive * dive * (3 - 2 * dive);

    this.backdropMat.uniforms.uTime.value = t;
    this.lightVeilMat.uniforms.uTime.value = t;
    this.lightVeilMat.uniforms.uIntensity.value = 1.0 - diveEase * 0.48;
    this.hexGlassMat.uniforms.uTime.value = t;
    this.primaryArc.mat.uniforms.uTime.value = t;
    this.primaryArc.mat.uniforms.uOpacity.value = 1.0 - diveEase * 0.72;
    this.secondaryArc.mat.uniforms.uTime.value = t;
    this.photon.mat.uniforms.uTime.value = t;

    // Living orbit & faceted rotation of the glowing Photon Crystal inside the chamber
    this.photon.group.position.set(
      -0.32 + Math.sin(t * 0.65) * 0.14,
      -0.28 + Math.cos(t * 0.52) * 0.12,
      -0.12 + Math.sin(t * 0.4) * 0.18 - diveEase * 1.4
    );
    this.photon.group.rotation.y = t * 0.72 + ctx.mouse.x * 0.4;
    this.photon.group.rotation.x = 0.35 + Math.sin(t * 0.5) * 0.25;
    this.photon.group.scale.setScalar(1.0 - diveEase * 0.55);

    const dotA = -Math.PI * 0.5 + Math.sin(t * 0.42) * 0.42;
    this.orbitDotA.position.set(Math.cos(dotA) * 1.28, Math.sin(dotA) * 1.28, 0.25);

    // Physical "Dive IN" depth motion: hex prism expands past viewport frame with subtle optical twist
    this.hexGroup.scale.setScalar(THREE.MathUtils.lerp(1.0, 1.72, diveEase));
    this.hexGroup.position.set(0, 0.05 + Math.sin(t * 0.48) * 0.04, THREE.MathUtils.lerp(0.3, 1.45, diveEase));
    this.hexGroup.rotation.y = 0.14 + Math.sin(t * 0.32) * 0.08 + ctx.mouse.x * 0.22 - diveEase * 0.12;
    this.hexGroup.rotation.x = 0.05 + Math.cos(t * 0.28) * 0.05 - ctx.mouse.y * 0.14;
    this.hexGroup.rotation.z = diveEase * 0.14;

    const aspectPull = Math.max(1.0, 1.48 / Math.max(ctx.aspect, 0.65));
    this.camera.position.x = ctx.mouse.x * 0.42 * (1 - diveEase * 0.4);
    this.camera.position.y = ctx.mouse.y * 0.24 * (1 - diveEase * 0.4);
    this.camera.position.z = THREE.MathUtils.lerp(10.6, 6.2, diveEase) * aspectPull;
    this.camera.lookAt(0, 0.02, 0);
  }

  public override render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    // Pass 1: Render optical darkroom, volumetric beam veil & dashed arcs into refractionRT
    renderer.setRenderTarget(this.refractionRT);
    renderer.clear();
    renderer.render(this.bgScene, this.camera);

    // Pass 2: Render background + real refracting Hollow Hexagonal Crystal Chamber
    this.hexGlassMat.uniforms.tBackground.value = this.refractionRT.texture;

    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.bgScene, this.camera);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }

  public override dispose(): void {
    this.refractionRT.dispose();
    super.dispose();
  }
}
