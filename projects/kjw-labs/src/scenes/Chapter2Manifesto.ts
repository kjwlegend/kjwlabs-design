import * as THREE from 'three';
import { FXScene, FrameContext } from '../engine/FXScene';
import {
  createBackdropMaterial,
  createDashedLightArc,
  createHexBevelFrameGeometry,
  createHexPrismGlassMaterial,
  createPrismEdgeMesh,
  createSpatialTextTexture,
} from './geometryHelpers';

/**
 * Chapter 2 (index 1): 02 // REFRACTION — Optical Manifesto & Emerging Spiraling Light Stream (150vh)
 *
 * Spatial Continuity:
 * - Receives the camera diving in from Chapter 1's Beveled Hollow Hexagonal Optical Chamber
 * - Sweeps the 6 beveled crystal walls over "FRONTIER / NEURAL / SYSTEMS" with true RGB refraction
 * - Launches 3 gracefully spiraling multi-thickness photonic light strands downward (no rigid pole!)
 *   that seamlessly weave into Chapter 3's undulating helical light stream!
 */
export class Chapter2Manifesto extends FXScene {
  private readonly bgScene = new THREE.Scene();
  private readonly refractionRT: THREE.WebGLRenderTarget;

  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly typoPlane: THREE.Mesh;
  private readonly typoMat: THREE.ShaderMaterial;
  private readonly exitStrandMats: THREE.ShaderMaterial[] = [];
  private readonly exitGroup = new THREE.Group();
  private readonly hexGroup = new THREE.Group();
  private readonly hexGlassMat: THREE.ShaderMaterial;

  constructor() {
    super(34, 0.1, 120);
    this.accentColor.set('#62b6ff');
    this.camera.position.set(0, 0, 9.5);

    this.refractionRT = new THREE.WebGLRenderTarget(1024, 576, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    // --- PASS 1: Manifesto Typography + Emerging Multi-Thickness Spiraling Light Strands ---
    this.backdropMat = createBackdropMaterial('#051224', '#02040a', '#48b8e0');
    this.backdropMat.uniforms.uGlowPos.value.set(0.48, 0.52);
    this.backdropMat.uniforms.uIntensity.value = 0.22;
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), this.backdropMat);
    bgMesh.position.set(0, 0, -14);
    this.bgScene.add(bgMesh);

    const typoTex = createSpatialTextTexture({
      width: 2048,
      height: 1024,
      draw: (ctx) => {
        ctx.fillStyle = '#f4f9ff';
        ctx.font = '700 132px "Syne", "Space Grotesk", sans-serif';
        ctx.textBaseline = 'top';
        ctx.shadowColor = 'rgba(80, 227, 194, 0.38)';
        ctx.shadowBlur = 18;
        ctx.fillText('FRONTIER', 170, 195);
        ctx.fillText('NEURAL', 170, 338);
        ctx.fillText('SYSTEMS', 170, 481);

        ctx.shadowBlur = 6;
        ctx.fillStyle = '#7cf7dc';
        ctx.font = '500 28px "JetBrains Mono", monospace';
        ctx.fillText('02 // REFRACTION · KJW LABS', 1170, 326);

        ctx.fillStyle = 'rgba(214, 232, 252, 0.84)';
        ctx.font = '400 25px "JetBrains Mono", monospace';
        const lines = [
          'LIGHT REVEALS STRUCTURE WHEN',
          'BENT THROUGH PRECISION GLASS.',
          'WE DECOMPOSE INTELLIGENCE INTO',
          'WORLD MODELS, NEURAL OPTICS &',
          'INTERPRETABLE CIRCUITS.',
          '',
          'WHERE PHYSICS MEETS COGNITION.',
        ];
        lines.forEach((line, i) => {
          ctx.fillText(line, 1170, 398 + i * 38);
        });
      },
    });

    this.typoMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uMap;
        uniform float uTime;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          float sweep = smoothstep(0.0, 1.0, sin(vUv.x * 3.0 - uTime * 0.4) * 0.5 + 0.5);
          gl_FragColor = vec4(tex.rgb * (1.0 + sweep * 0.18), tex.a);
        }
      `,
      uniforms: {
        uMap: { value: typoTex },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    });

    this.typoPlane = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 6.6), this.typoMat);
    this.typoPlane.position.set(0, 0.18, -2.8);
    this.bgScene.add(this.typoPlane);

    // Three gracefully spiraling multi-thickness light strands emerging downward into Chapter 3!
    const strandConfigs = [
      { amp: 0.42, freq: 1.6, phase: 0.0, radius: 0.042, colorA: '#50e3c2', colorB: '#62b6ff', dashed: false },
      { amp: 0.68, freq: 2.3, phase: 2.1, radius: 0.02, colorA: '#4fd1ff', colorB: '#8e84ff', dashed: false },
      { amp: 0.92, freq: 2.9, phase: 4.2, radius: 0.01, colorA: '#7cf7dc', colorB: '#9d7bff', dashed: true },
    ];

    strandConfigs.forEach((cfg) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const y = -0.9 - u * 10.5;
        const spread = Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5);
        const angle = u * Math.PI * cfg.freq + cfg.phase;
        pts.push(
          new THREE.Vector3(
            Math.cos(angle) * cfg.amp * spread,
            y,
            -1.4 + Math.sin(angle) * cfg.amp * 0.65 * spread
          )
        );
      }
      if (cfg.dashed) {
        const arc = createDashedLightArc(pts, {
          radius: cfg.radius,
          colorA: cfg.colorA,
          colorB: cfg.colorB,
          speed: 1.4,
        });
        arc.mat.uniforms.uOpacity.value = 0.4;
        this.exitStrandMats.push(arc.mat);
        this.exitGroup.add(arc.mesh);
      } else {
        const curve = new THREE.CatmullRomCurve3(pts);
        const geo = new THREE.TubeGeometry(curve, 96, cfg.radius, 10, false);
        const mat = new THREE.ShaderMaterial({
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormal;
            varying vec3 vViewDir;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vNormal = normalize(mat3(modelMatrix) * normal);
              vViewDir = normalize(cameraPosition - wp.xyz);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            precision highp float;
            varying vec2 vUv;
            varying vec3 vNormal;
            varying vec3 vViewDir;
            uniform float uTime;
            uniform float uOpacity;
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            void main() {
              float core = pow(clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), 1.4);
              float pulse = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 2.6);
              float fade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
              vec3 col = mix(uColorA, uColorB, vUv.x);
              col = mix(col, vec3(0.95, 0.99, 1.0), core * 0.65);
              gl_FragColor = vec4(col * (1.1 + pulse * 0.4), fade * (0.45 + core * 0.55) * uOpacity);
            }
          `,
          uniforms: {
            uTime: { value: 0 },
            uOpacity: { value: 0.45 },
            uColorA: { value: new THREE.Color(cfg.colorA) },
            uColorB: { value: new THREE.Color(cfg.colorB) },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        this.exitStrandMats.push(mat);
        this.exitGroup.add(new THREE.Mesh(geo, mat));
      }
    });
    this.bgScene.add(this.exitGroup);

    // --- PASS 2: Hollow Beveled Hexagonal Optical Frame (matching Chapter 1 dive-in pose!) ---
    const frameGeo = createHexBevelFrameGeometry(2.26, 1.66, 0.96);
    this.hexGlassMat = createHexPrismGlassMaterial({
      paletteMode: 'incidence',
      refraction: 0.088,
      dispersion: 0.46,
      opacity: 0.9,
    });
    this.hexGlassMat.uniforms.uHasBg.value = 1.0;

    const hexFrameMesh = new THREE.Mesh(frameGeo, this.hexGlassMat);
    const hexEdges = createPrismEdgeMesh(frameGeo, '#a8f4ee', 0.46);

    const innerPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * 0.5 + ((i % 6) * Math.PI) / 3;
      innerPts.push(new THREE.Vector3(Math.cos(a) * 1.38, Math.sin(a) * 1.38, -0.35));
    }
    const innerWire = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(innerPts),
      new THREE.LineBasicMaterial({
        color: '#6ce8e0',
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
      })
    );

    this.hexGroup.add(hexFrameMesh, hexEdges, innerWire);
    this.hexGroup.scale.setScalar(1.48);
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

    this.backdropMat.uniforms.uTime.value = t;
    this.typoMat.uniforms.uTime.value = t;
    this.hexGlassMat.uniforms.uTime.value = t;

    this.typoPlane.position.y = 0.36 - p * 1.05;
    this.typoPlane.position.x = -ctx.mouse.x * 0.18;

    const strandReveal = 0.22 + THREE.MathUtils.smoothstep(p, 0.22, 0.9) * 0.85;
    this.exitGroup.rotation.y = t * 0.16 + p * 0.9;
    this.exitStrandMats.forEach((m) => {
      m.uniforms.uTime.value = t;
      m.uniforms.uOpacity.value = strandReveal;
    });

    this.hexGroup.position.x = Math.sin(p * Math.PI) * 0.36 + ctx.mouse.x * 0.22;
    this.hexGroup.position.y = 0.05 + p * 0.95 - ctx.mouse.y * 0.14;
    this.hexGroup.rotation.y = 0.02 + p * 0.32 + ctx.mouse.x * 0.22 + Math.sin(t * 0.32) * 0.06;
    this.hexGroup.rotation.x = 0.05 - ctx.mouse.y * 0.14;
    this.hexGroup.scale.setScalar(THREE.MathUtils.lerp(1.48, 1.68, p));

    const aspectPull = Math.max(1.0, 1.56 / Math.max(ctx.aspect, 0.65));
    this.camera.position.set(ctx.mouse.x * 0.28, ctx.mouse.y * 0.16 - p * 0.42, (9.5 + p * 0.7) * aspectPull);
    this.camera.lookAt(0, -p * 0.32, 0);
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
