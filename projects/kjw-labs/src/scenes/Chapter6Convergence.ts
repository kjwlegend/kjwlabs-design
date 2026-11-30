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
 * Chapter 6 (index 5): 06 // COHERENCE — Mirror Echo of Chapter 1's Hexagonal Chamber (280vh)
 *
 * Opening <-> Ending Architectural Symmetry:
 * - Chapter 1 (01 // INCIDENCE): A single sweeping photonic trajectory enters & splits inside
 *   the Emerald-Sapphire-Amethyst Beveled Hollow Hexagonal Optical Chamber.
 * - Chapter 6 (06 // COHERENCE): Three multi-wavelength dashed trajectories (emerald, sapphire,
 *   amethyst — echoing every chapter traveled!) converge FROM outer space INTO the Twin
 *   Beveled Hollow Hexagonal Chamber (Amethyst -> Cyan -> Warm Pearl-Gold bevels), fusing at
 *   the central radiant Diamond Photon Core and illuminating a pure coherent beam outward.
 *
 * Concludes cleanly above the finite KJW Labs Finale Footer.
 */
export class Chapter6Convergence extends FXScene {
  private readonly bgScene = new THREE.Scene();
  private readonly refractionRT: THREE.WebGLRenderTarget;

  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly coherenceGlowMat: THREE.ShaderMaterial;

  private readonly hexGroup = new THREE.Group();
  private readonly hexGlassMat: THREE.ShaderMaterial;
  private readonly photon: { group: THREE.Group; mat: THREE.ShaderMaterial };
  private readonly convergingArcs: { mat: THREE.ShaderMaterial }[] = [];
  private readonly orbitDot: THREE.Mesh;

  constructor() {
    super(34, 0.1, 140);
    this.accentColor.set('#8e84ff');
    this.camera.position.set(0, 0, 11.0);

    this.refractionRT = new THREE.WebGLRenderTarget(1024, 576, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    // --- PASS 1: Deep Indigo-Sapphire Sanctuary + Converging Coherent Light Field ---
    this.backdropMat = createBackdropMaterial('#0b1026', '#02040a', '#7b74f5');
    this.backdropMat.uniforms.uGlowPos.value.set(0.5, 0.56);
    this.backdropMat.uniforms.uIntensity.value = 0.24;
    const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(70, 44), this.backdropMat);
    bgPlane.position.set(0, 0, -24);
    this.bgScene.add(bgPlane);

    // Subtle mirror optical bench framing lines matching Chapter 1
    const gridVerts = [
      -14, 3.1, -6, 14, 3.1, -6,
      -1.8, -10, -8, -1.8, 10, -8,
      5.4, -10, -10, 5.4, 10, -10,
    ];
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
    this.bgScene.add(
      new THREE.LineSegments(
        gridGeo,
        new THREE.LineBasicMaterial({
          color: '#8f88ff',
          transparent: true,
          opacity: 0.1,
          blending: THREE.AdditiveBlending,
        })
      )
    );

    // Volumetric Coherence Light Veil: emerald/violet from left converging -> warm pearl-gold exiting right
    this.coherenceGlowMat = new THREE.ShaderMaterial({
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
          vec2 p = vUv - vec2(0.5, 0.54);
          // Mirror diagonal slope compared to Chapter 1!
          float rotY = p.y * 0.88 + p.x * 0.45;
          float beam = exp(-pow(rotY / 0.12, 2.0));
          float halo = exp(-pow(rotY / 0.34, 2.0)) * 0.34;
          float fadeX = smoothstep(0.5, 0.08, abs(p.x));

          vec3 colLeft = mix(vec3(0.48, 0.44, 0.96), vec3(0.32, 0.9, 0.8), smoothstep(-0.2, 0.2, p.y));
          vec3 colRight = vec3(1.0, 0.88, 0.62);
          vec3 col = mix(colLeft, colRight, smoothstep(-0.15, 0.28, p.x));

          float pulse = 0.88 + 0.12 * sin(uTime * 0.9 - p.x * 6.0);
          float a = (beam * 0.34 + halo * 0.24) * fadeX * pulse * uIntensity;
          gl_FragColor = vec4(col * a * 1.45, a);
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
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), this.coherenceGlowMat);
    veil.position.set(0, 0, -4.5);
    this.bgScene.add(veil);

    // Three Sweeping Curved Dashed Photonic Trajectories CONVERGING into the Twin Hexagonal Chamber!
    const arcSpecs = [
      {
        pts: [
          new THREE.Vector3(-8.8, 3.6, -1.5),
          new THREE.Vector3(-3.2, 1.8, -0.4),
          new THREE.Vector3(0.0, 0.58, 0.12), // converges dead-center onto Photon Core!
          new THREE.Vector3(3.6, -0.55, -0.3),
          new THREE.Vector3(8.6, -1.8, -1.2),
        ],
        colorA: '#7a6bff',
        colorB: '#ffe2a6',
        radius: 0.017,
        speed: 1.5,
      },
      {
        pts: [
          new THREE.Vector3(-8.4, 0.55, -2.0),
          new THREE.Vector3(-2.8, 0.58, -0.5),
          new THREE.Vector3(0.0, 0.58, 0.08),
          new THREE.Vector3(3.5, 0.35, -0.4),
          new THREE.Vector3(8.6, -0.45, -1.5),
        ],
        colorA: '#50e3c2',
        colorB: '#fff0cc',
        radius: 0.013,
        speed: 1.25,
      },
      {
        pts: [
          new THREE.Vector3(-8.2, -2.3, -1.6),
          new THREE.Vector3(-2.8, -0.65, -0.35),
          new THREE.Vector3(0.0, 0.58, 0.1),
          new THREE.Vector3(3.4, 1.25, -0.5),
          new THREE.Vector3(8.4, 0.85, -1.6),
        ],
        colorA: '#48b8ff',
        colorB: '#f5b96b',
        radius: 0.012,
        speed: 1.1,
      },
    ];

    arcSpecs.forEach((spec) => {
      const arc = createDashedLightArc(spec.pts, {
        radius: spec.radius,
        colorA: spec.colorA,
        colorB: spec.colorB,
        speed: spec.speed,
      });
      this.convergingArcs.push({ mat: arc.mat });
      this.bgScene.add(arc.mesh);
    });

    // --- PASS 2: Mirror Twin Beveled Hollow Hexagonal Synthesis Chamber ---
    const frameGeo = createHexBevelFrameGeometry(2.1, 1.5, 0.92);
    this.hexGlassMat = createHexPrismGlassMaterial({
      paletteMode: 'coherence',
      refraction: 0.068,
      dispersion: 0.38,
      opacity: 0.96,
    });
    this.hexGlassMat.uniforms.uHasBg.value = 1.0;

    const hexFrame = new THREE.Mesh(frameGeo, this.hexGlassMat);
    const hexEdges = createPrismEdgeMesh(frameGeo, '#e6ddff', 0.48);

    const tunnel = createHexOpticalTunnel({
      innerR: 1.49,
      depth: 2.6,
      lineColor: '#9b96ff',
      coreColor: '#f5d28c',
    });

    // Centered Radiant Diamond Photon Core (where all 3 trajectories coalesce in Coherence!)
    this.photon = createPhotonCrystal();
    this.photon.mat.uniforms.uColorA.value.set('#fff2cc');
    this.photon.mat.uniforms.uColorB.value.set('#7c84ff');
    this.photon.group.scale.setScalar(1.18);
    this.photon.group.position.set(0, 0, -0.08);

    this.orbitDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#fff6de' })
    );
    this.orbitDot.position.set(0.14, 1.18, 0.25);

    this.hexGroup.add(tunnel, hexFrame, hexEdges, this.photon.group, this.orbitDot);
    // Framed cleanly above the lower-third Finale Footer!
    this.hexGroup.position.set(0, 0.58, 0.3);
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
    // Exact REVERSE "Emerge OUT" curve mirroring Chapter 1's "Dive IN"!
    // Starts deep inside the huge glowing hexagonal crystal aperture (p = 0.0) and smoothly pulls
    // backwards out into open optical space (p = 0.78 -> 1.0) to reveal the full Twin Chamber + Finale!
    const emerge = THREE.MathUtils.smoothstep(p, 0.0, 0.78);
    const emergeEase = emerge * emerge * (3 - 2 * emerge);
    const inv = 1.0 - emergeEase; // 1.0 deep inside -> 0.0 emerged outside

    this.backdropMat.uniforms.uTime.value = t;
    this.coherenceGlowMat.uniforms.uTime.value = t;
    this.coherenceGlowMat.uniforms.uIntensity.value = 0.38 + emergeEase * 0.68;
    this.hexGlassMat.uniforms.uTime.value = t;
    this.photon.mat.uniforms.uTime.value = t;
    this.convergingArcs.forEach((a) => {
      a.mat.uniforms.uTime.value = t;
      a.mat.uniforms.uOpacity.value = 0.18 + emergeEase * 0.78;
    });

    // Radiant Diamond Photon Core emerges from deep inside the tunnel to lock dead-center
    this.photon.group.position.set(0, 0, THREE.MathUtils.lerp(-1.45, -0.08, emergeEase));
    this.photon.group.scale.setScalar(THREE.MathUtils.lerp(0.62, 1.18, emergeEase));
    this.photon.group.rotation.y = -t * 0.78 + ctx.mouse.x * 0.35;
    this.photon.group.rotation.x = 0.35 + Math.cos(t * 0.55) * 0.22;

    const dotA = Math.PI * 0.5 + Math.sin(t * 0.42) * 0.42;
    this.orbitDot.position.set(Math.cos(dotA) * 1.18, Math.sin(dotA) * 1.18, 0.25);

    // Reverse depth pullback: giant bevels framing edges (scale 2.02, z 1.75) -> serene emerged chamber (scale 1.0, z 0.3)
    this.hexGroup.scale.setScalar(THREE.MathUtils.lerp(2.02, 1.0, emergeEase));
    this.hexGroup.position.set(
      0,
      THREE.MathUtils.lerp(0.05, 0.6, emergeEase) + Math.sin(t * 0.48) * 0.04,
      THREE.MathUtils.lerp(1.75, 0.3, emergeEase)
    );
    this.hexGroup.rotation.y = -0.14 * emergeEase + Math.sin(t * 0.32) * 0.08 + ctx.mouse.x * 0.22;
    this.hexGroup.rotation.x = -0.05 * emergeEase + Math.cos(t * 0.28) * 0.05 - ctx.mouse.y * 0.14;
    this.hexGroup.rotation.z = -0.16 * inv;

    const aspectPull = Math.max(1.0, 1.48 / Math.max(ctx.aspect, 0.65));
    this.camera.position.x = ctx.mouse.x * 0.38 * (0.4 + 0.6 * emergeEase);
    this.camera.position.y = ctx.mouse.y * 0.2 * (0.4 + 0.6 * emergeEase);
    this.camera.position.z = THREE.MathUtils.lerp(5.2, 11.1, emergeEase) * aspectPull;
    this.camera.lookAt(0, THREE.MathUtils.lerp(0.02, 0.14, emergeEase), 0);
  }

  public override render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    renderer.setRenderTarget(this.refractionRT);
    renderer.clear();
    renderer.render(this.bgScene, this.camera);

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
