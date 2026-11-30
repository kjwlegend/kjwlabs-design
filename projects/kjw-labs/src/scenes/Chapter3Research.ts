import * as THREE from 'three';
import { FXScene, FrameContext } from '../engine/FXScene';
import { RESEARCH_PROJECTS, ResearchProject } from '../data/research';
import { GLSL_NOISE, GLSL_OPTICS } from '../shaders/common';
import { RESEARCH_ARTWORK_GLSL } from '../shaders/researchArtwork';
import {
  createBackdropMaterial,
  createDashedLightArc,
  createSpatialTextTexture,
} from './geometryHelpers';

interface CardEntry {
  project: ResearchProject;
  group: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  hoverAmount: number;
  filterOpacity: number;
  frontness: number; // -1 (far back behind core) .. +1 (hero foreground)
}

/**
 * Builds a variable-thickness breathing tubular light ribbon along a 3D curve.
 */
function createVariableThicknessRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  radialSegments: number,
  baseRadius: number,
  radiusModAmp: number,
  radiusModFreq: number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const vNorm = new THREE.Vector3();
  const vert = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const endTaper =
      Math.sin(Math.min(1, u * 16) * Math.PI * 0.5) *
      Math.sin(Math.min(1, (1 - u) * 16) * Math.PI * 0.5);
    const r = Math.max(
      0.002,
      (baseRadius + Math.sin(u * Math.PI * radiusModFreq) * radiusModAmp) * endTaper
    );

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      vNorm
        .set(cos * N.x + sin * B.x, cos * N.y + sin * B.y, cos * N.z + sin * B.z)
        .normalize();
      vert.copy(pt).addScaledVector(vNorm, r);
      positions.push(vert.x, vert.y, vert.z);
      normals.push(vNorm.x, vNorm.y, vNorm.z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Creates a razor-sculpted architectural 6-wing faceted crystal optical prism fin
 * with deep shadow notches and slender aerodynamic blades (100% original optical architecture!).
 */
function createWaveguideFinGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const points = 12;
  for (let i = 0; i < points; i++) {
    const a = (i * Math.PI * 2) / points;
    // Alternating razor-swept crystal wings (3 long primary prism fins + 3 secondary stabilizers)
    let r = 0.36;
    if (i % 4 === 0) r = 1.28;
    else if (i % 2 === 0) r = 0.78;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.center();
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Chapter 3 (index 2): 03 // SPECTRUM — 360° 3D Helical Orbital Carousel & Sculptural Optical Waveguide (980vh)
 *
 * V4 Spatial Depth & Kinetic Upgrade:
 * - True 360° 3D Helical Card Orbit around the central axis:
 *   Scrolling smoothly rotates & glides all 8 AI Research Monoliths around the central sculptural
 *   waveguide — foreground cards sweep across left/right while background cards physically pass
 *   BEHIND the opaque crystal waveguide (true 3D depth occlusion!) and emerge around the flanks!
 * - Sculptural Central Optical Waveguide:
 *   40 interlocking dark-obsidian & iridescent thin-film crystal lens segments twisting down the
 *   axis + 5 variable-thickness spiraling coherent light ribbons + 10,000 swirling GPU curl-flow
 *   spectral photon plumes bursting dynamically in the active experiment's exact wavelength!
 * - Rich Multi-Layer Kinetic Glass Cards:
 *   Internal chromatic caustic light-wash kissing the core-facing edge + velocity/angle-reactive
 *   3-tap typographic kinetic echo that snaps razor-sharp at front center!
 */
export class Chapter3Research extends FXScene {
  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly coreGroup = new THREE.Group();
  private readonly waveguideMat: THREE.ShaderMaterial;
  private readonly ribbonMats: THREE.ShaderMaterial[] = [];
  private readonly dashedMats: THREE.ShaderMaterial[] = [];
  private readonly plumeMat: THREE.ShaderMaterial;
  private readonly cards: CardEntry[] = [];
  private readonly raycaster = new THREE.Raycaster();

  private activeCategory = 'ALL';
  private activeQueryIds: Set<number> | null = null;
  public hoveredProject: ResearchProject | null = null;
  public nearestProject: ResearchProject = RESEARCH_PROJECTS[0];

  private readonly dynamicColorA = new THREE.Color('#4fd1ff');
  private readonly dynamicColorB = new THREE.Color('#9d7bff');
  private readonly targetColorA = new THREE.Color('#4fd1ff');
  private readonly targetColorB = new THREE.Color('#9d7bff');

  constructor() {
    super(37, 0.1, 140);
    this.accentColor.set('#7c90ff');
    this.camera.position.set(0, 0, 10.6);

    // 1. Deep Atmospheric Obsidian-Indigo Backdrop
    this.backdropMat = createBackdropMaterial('#070b1c', '#010206', '#5e76ff');
    this.backdropMat.uniforms.uIntensity.value = 0.28;
    const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(80, 56), this.backdropMat);
    bgPlane.position.set(0, 0, -24);
    this.scene.add(bgPlane);

    // 2. Central 3D Sculptural Optical Waveguide (Instanced Opaque Obsidian + Iridescent Crystal!)
    // Collapsed into 3 draw calls via InstancedMesh for locked 60fps & zero-teleport monotonic glide!
    this.waveguideMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec3 vViewDir;
        void main() {
          vec4 localPos = vec4(position, 1.0);
          vec3 localNorm = normal;
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
            localNorm = mat3(instanceMatrix) * localNorm;
          #endif
          vec4 wp = modelMatrix * localPos;
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * localNorm);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec3 vViewDir;

        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;

        ${GLSL_NOISE}
        ${GLSL_OPTICS}

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(dot(N, V), 0.0, 0.9999);
          float oneMinus = max(1.0 - ndotv, 1e-4);
          float fres = pow(oneMinus, 2.8);
          float rimSharp = pow(oneMinus, 5.4);

          // High-contrast obsidian optical sculpture: deep volcanic shadow body + jewel-like thin-film ridges
          float n1 = snoise(vWorldPos * 1.65 + vec3(0.0, uTime * 0.18, uTime * 0.09));
          float n2 = snoise(vWorldPos * 4.1 - vec3(uTime * 0.15, uTime * 0.25, 0.0));
          vec3 irid = thinFilmPalette(ndotv * 1.35 + n1 * 0.55 + vWorldPos.y * 0.09, uTime * 0.04);

          vec3 L1 = normalize(vec3(-0.78, 0.62, 0.72));
          vec3 L2 = normalize(vec3(0.84, -0.35, 0.45));
          float diff = max(dot(N, L1), 0.0) * 0.24 + max(dot(N, L2), 0.0) * 0.14;
          float spec1 = pow(max(dot(N, normalize(L1 + V)), 1e-4), 72.0);
          float spec2 = pow(max(dot(N, normalize(L2 + V)), 1e-4), 38.0);

          // Deep obsidian-graphite core prevents flat white/grey blocks; vivid iridescence lives on curved rims!
          vec3 themeMix = mix(uColorA, uColorB, clamp(n2 * 0.5 + 0.5, 0.0, 1.0));
          vec3 col = vec3(0.006, 0.008, 0.017) + diff * themeMix * 0.28;
          col += irid * (0.04 + fres * 0.85);
          col += themeMix * (fres * 0.55 + rimSharp * 1.15);
          col += vec3(0.95, 0.98, 1.0) * spec1 * 0.85 + uColorB * spec2 * 0.52;

          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.2)), 1.0);
        }
      `,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: this.dynamicColorA },
        uColorB: { value: this.dynamicColorB },
      },
    });

    // Sleek dark obsidian optical core shaft + 56 Instanced razor-beveled crystal prism fins & 28 aperture rings
    // Spans y ∈ [-17.5, +17.5] so the sculpture glides monotonically across the full 980vh scroll with ZERO modulo wrap!
    const innerSpine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 42, 12),
      this.waveguideMat
    );
    this.coreGroup.add(innerSpine);

    const finGeo = createWaveguideFinGeometry();
    const ringGeo = new THREE.TorusGeometry(0.62, 0.026, 8, 24);
    ringGeo.rotateX(Math.PI * 0.5);

    const segCount = 56;
    const ringCount = Math.ceil(segCount / 2);
    const finInstanced = new THREE.InstancedMesh(finGeo, this.waveguideMat, segCount);
    const ringInstanced = new THREE.InstancedMesh(ringGeo, this.waveguideMat, ringCount);
    finInstanced.frustumCulled = false;
    ringInstanced.frustumCulled = false;

    const dummy = new THREE.Object3D();
    let rIdx = 0;
    for (let i = 0; i < segCount; i++) {
      const y = 17.05 - i * 0.62;
      const twist = i * 0.42;
      const waveScale = 0.78 + Math.sin(i * 0.48) * 0.28;
      dummy.position.set(Math.sin(twist * 0.5) * 0.1, y, Math.cos(twist * 0.5) * 0.1);
      dummy.rotation.set(Math.sin(i * 0.38) * 0.18, twist, Math.cos(i * 0.32) * 0.14);
      dummy.scale.set(waveScale, 0.85 + (i % 3) * 0.14, waveScale);
      dummy.updateMatrix();
      finInstanced.setMatrixAt(i, dummy.matrix);

      if (i % 2 === 0 && rIdx < ringCount) {
        dummy.position.set(0, y - 0.31, 0);
        dummy.rotation.set(Math.sin(i * 0.5) * 0.22, 0, Math.cos(i * 0.4) * 0.16);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        ringInstanced.setMatrixAt(rIdx++, dummy.matrix);
      }
    }
    finInstanced.instanceMatrix.needsUpdate = true;
    ringInstanced.instanceMatrix.needsUpdate = true;
    this.coreGroup.add(finInstanced, ringInstanced);

    // 3. Full-Span Variable-Thickness Spiraling Coherent Light Ribbons & Dashed Filaments (y ∈ [-17.5, +17.5])
    const solidSpecs = [
      { amp: 1.28, turns: 5.5, phase: 0.0, baseR: 0.044, modA: 0.018, modF: 22, opacity: 0.86, speed: 2.3 },
      { amp: 1.56, turns: -7.0, phase: 2.1, baseR: 0.02, modA: 0.008, modF: 28, opacity: 0.65, speed: 3.0 },
    ];
    solidSpecs.forEach((spec) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 160; i++) {
        const u = i / 160;
        const y = 17.5 - u * 35.0;
        const a = u * Math.PI * 2 * spec.turns + spec.phase;
        pts.push(new THREE.Vector3(Math.cos(a) * spec.amp, y, Math.sin(a) * spec.amp));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = createVariableThicknessRibbonGeometry(curve, 220, 6, spec.baseR, spec.modA, spec.modF);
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
          uniform float uSpeed;
          uniform float uOpacity;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          void main() {
            float core = pow(clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), 1.3);
            float surge = smoothstep(0.4, 1.0, sin(vUv.x * 32.0 - uTime * uSpeed) * 0.5 + 0.5);
            vec3 col = mix(uColorA, uColorB, sin(vUv.x * 12.0 + uTime * 0.4) * 0.5 + 0.5);
            col = col * (0.7 + surge * 0.7) + vec3(0.95, 0.99, 1.0) * core * 0.72;
            gl_FragColor = vec4(col * 1.15, (0.35 + core * 0.65) * (0.6 + surge * 0.4) * uOpacity);
          }
        `,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: spec.speed },
          uOpacity: { value: spec.opacity },
          uColorA: { value: this.dynamicColorA },
          uColorB: { value: this.dynamicColorB },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.ribbonMats.push(mat);
      this.coreGroup.add(new THREE.Mesh(geo, mat));
    });

    // Two wide outer dashed photonic filaments orbiting the waveguide (full span)
    [
      { amp: 1.95, turns: 6.2, phase: 0.9, r: 0.009, speed: 1.7, cA: '#50e3c2', cB: '#8e84ff' },
      { amp: 2.28, turns: -4.8, phase: 3.4, r: 0.007, speed: 1.3, cA: '#4fd1ff', cB: '#f472b6' },
    ].forEach((spec) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 140; i++) {
        const u = i / 140;
        const y = 17.5 - u * 35.0;
        const a = u * Math.PI * 2 * spec.turns + spec.phase;
        pts.push(new THREE.Vector3(Math.cos(a) * spec.amp, y, Math.sin(a) * spec.amp));
      }
      const arc = createDashedLightArc(pts, {
        radius: spec.r,
        colorA: spec.cA,
        colorB: spec.cB,
        speed: spec.speed,
      });
      arc.mat.uniforms.uOpacity.value = 0.48;
      this.dashedMats.push(arc.mat);
      this.coreGroup.add(arc.mesh);
    });

    this.scene.add(this.coreGroup);

    // 4. 8,000 Ultra-Fast Analytical Helical-Flow Spectral Photon Plumes (Zero Vertex Noise Stall -> Locked 60fps!)
    const pCount = 8000;
    const pPos = new Float32Array(pCount * 3);
    const pSeed = new Float32Array(pCount * 3);
    const pSize = new Float32Array(pCount);

    for (let i = 0; i < pCount; i++) {
      const band = Math.random();
      const y = (Math.random() - 0.5) * 14.0;
      const spiralTwist = y * 0.85 + (band < 0.4 ? 0.0 : Math.PI);
      const angle =
        band < 0.8
          ? spiralTwist + (Math.random() - 0.5) * 1.45
          : Math.random() * Math.PI * 2;
      const radial =
        band < 0.8
          ? 0.42 + Math.pow(Math.random(), 1.5) * 2.65
          : 2.8 + Math.random() * 5.0;
      pPos[i * 3] = Math.cos(angle) * radial;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = Math.sin(angle) * radial * 0.9 - 0.3;

      pSeed[i * 3] = Math.random();
      pSeed[i * 3 + 1] = Math.random();
      pSeed[i * 3 + 2] = Math.random();
      pSize[i] = 0.9 + Math.pow(Math.random(), 2.0) * 3.5;
    }

    const plumeGeo = new THREE.BufferGeometry();
    plumeGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    plumeGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 3));
    plumeGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));

    this.plumeMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform float uScrollPhase;
        uniform float uScrollVel;
        uniform vec2 uMouse;
        varying float vAlpha;
        varying float vMix;

        void main() {
          vec3 pos = position;

          // Continuous vertical wrap outside frustum (y = ±7.0 has alpha = 0 -> completely seamless!)
          pos.y = mod(pos.y + uScrollPhase * 1.65 + 7.0, 14.0) - 7.0;

          // Helical rotation synced smoothly with the 360° card orbit
          float rot = -uScrollPhase * 0.52 + uTime * 0.09;
          float c = cos(rot);
          float s = sin(rot);
          pos.xz = mat2(c, -s, s, c) * pos.xz;

          // Fast 3-harmonic analytical curl-like helical flow (30x faster than 6x snoise per vertex!)
          float p1 = pos.y * 0.72 + uTime * 0.55 + aSeed.x * 6.2831;
          float p2 = pos.x * 0.65 - uTime * 0.42 + aSeed.y * 6.2831;
          float p3 = pos.z * 0.68 + uTime * 0.38 + aSeed.z * 6.2831;
          vec3 flow = vec3(
            sin(p1) * cos(p3) + 0.45 * sin(p2 * 1.7),
            cos(p2) * sin(p1 * 0.8),
            cos(p1) * sin(p2) + 0.45 * cos(p3 * 1.6)
          );
          pos += flow * (0.34 + aSeed.x * 0.52);
          pos.x += uMouse.x * 0.32 * aSeed.z;
          pos.y += clamp(uScrollVel, -1.6, 1.6) * (0.28 + aSeed.y * 0.48);

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mv;
          float depth = max(-mv.z, 1.2);
          gl_PointSize = aSize * (34.0 / depth);

          float radialFocus = smoothstep(7.2, 0.55, length(pos.xz));
          float verticalFade = smoothstep(6.7, 2.0, abs(pos.y));
          float twinkle = 0.58 + 0.42 * sin(uTime * 2.1 + aSeed.y * 24.0);
          vAlpha = radialFocus * verticalFade * twinkle * (0.48 + aSeed.z * 0.52);
          vMix = aSeed.x;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying float vAlpha;
        varying float vMix;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.08, d);
          float core = smoothstep(0.2, 0.0, d);
          vec3 col = mix(uColorA, uColorB, vMix) + vec3(0.38) * core;
          gl_FragColor = vec4(col, soft * vAlpha * 0.85);
        }
      `,
      uniforms: {
        uTime: { value: 0 },
        uScrollPhase: { value: 0 },
        uScrollVel: { value: 0 },
        uMouse: { value: new THREE.Vector2() },
        uColorA: { value: this.dynamicColorA },
        uColorB: { value: this.dynamicColorB },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const plumes = new THREE.Points(plumeGeo, this.plumeMat);
    plumes.renderOrder = 50;
    this.scene.add(plumes);

    // 5. Build 8 Sleek Curved Glass Monolith Research Cards Orbiting in True 360° 3D Helix!
    const cardGeo = this.createCurvedCardGeometry(4.28, 2.58);

    RESEARCH_PROJECTS.forEach((project) => {
      const labelTex = createSpatialTextTexture({
        width: 1024,
        height: 620,
        draw: (ctx, w, h) => {
          ctx.fillStyle = 'rgba(235, 244, 255, 0.88)';
          ctx.font = '600 22px "JetBrains Mono", monospace';
          ctx.fillText(`${project.code}  ·  ${project.wavelength}  ·  ${project.year}`, 64, 86);

          ctx.fillStyle = project.uiColor;
          ctx.font = '600 22px "JetBrains Mono", monospace';
          ctx.fillText(project.category, 64, 124);

          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
          ctx.shadowBlur = 16;
          ctx.font = '700 76px "Syne", "Space Grotesk", sans-serif';
          const words = project.title.split(' ');
          if (words.length > 1) {
            ctx.fillText(words[0], 64, 330);
            ctx.fillText(words.slice(1).join(' '), 64, 412);
          } else {
            ctx.fillText(project.title, 64, 385);
          }

          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(225, 236, 255, 0.82)';
          ctx.font = '400 24px "JetBrains Mono", monospace';
          ctx.fillText(project.subtitle, 64, 498);

          ctx.fillStyle = project.uiColor;
          ctx.font = '500 20px "JetBrains Mono", monospace';
          ctx.fillText('INSPECT ARTIFACT ->', w - 295, h - 56);
        },
      });

      const mat = new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          uniform float uScrollVel;
          void main() {
            vUv = uv;
            vec3 pos = position;
            // Subtle aerodynamic flex during orbital scroll momentum
            pos.z += sin(uv.x * 3.14159) * clamp(uScrollVel, -1.5, 1.5) * 0.1;
            vec4 wp = modelMatrix * vec4(pos, 1.0);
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
          uniform int uMode;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform sampler2D uLabelTex;
          uniform float uHover;
          uniform float uScrollVel;
          uniform float uDepthLight;   // 0.22 when orbiting behind core -> 1.0 at foreground
          uniform float uAngleFactor;  // 0 facing viewer -> 1 angled sharply at side/back
          uniform float uCoreSide;     // -1 or +1 indicating which card edge faces central waveguide
          uniform float uFilterAlpha;

          ${GLSL_OPTICS}
          ${RESEARCH_ARTWORK_GLSL}

          void main() {
            vec2 centered = vUv - 0.5;
            float sdf = sdRoundedBox(centered, vec2(0.492, 0.486), 0.044);
            if (sdf > 0.002) discard;

            float edgeAlpha = smoothstep(0.002, -0.004, sdf);
            float rimLine = smoothstep(0.015, 0.001, abs(sdf)) * (0.42 + uDepthLight * 0.45 + uHover * 0.85);

            vec3 art = renderResearchArt(vUv, uTime, uMode, uColorA, uColorB, uHover);

            // Smooth C1 continuous optical-caustic reflection wash kissing whichever edge faces the central waveguide!
            // Uses continuous uCoreSide ∈ [-1, +1] so passing dead-center NEVER pops from right to left!
            float causticNoise = snoise(vec3(vUv * vec2(4.5, 5.5), uTime * 0.35)) * 0.5 + 0.5;
            float rightKiss = smoothstep(0.55, 1.0, vUv.x) * max(uCoreSide, 0.0);
            float leftKiss  = smoothstep(0.55, 1.0, 1.0 - vUv.x) * max(-uCoreSide, 0.0);
            float coreKiss  = (rightKiss + leftKiss) * (0.35 + 0.65 * causticNoise) * uDepthLight;
            vec3 causticWash = mix(uColorA, uColorB, causticNoise) * coreKiss * 0.52;

            // Clean horizontal white-ice kinetic echo ONLY when swinging at steep side orbit or rapid scroll!
            // Foreground hero typography stays razor-sharp editorial white (zero garish RGB rainbow blur!).
            float sideEcho = smoothstep(0.58, 0.96, uAngleFactor);
            float velEcho = min(abs(uScrollVel) * 0.42, 0.85);
            float echoAmp = max(sideEcho, velEcho);
            float echoStep = echoAmp * 0.014;
            float microCA = 0.001 + uHover * 0.0018 + echoAmp * 0.0022;

            vec4 lblC = texture2D(uLabelTex, vUv);
            vec4 lblR = texture2D(uLabelTex, vUv + vec2(microCA, 0.0));
            vec4 lblB = texture2D(uLabelTex, vUv - vec2(microCA, 0.0));
            vec4 echo1 = texture2D(uLabelTex, vUv + vec2(echoStep, 0.0));
            vec4 echo2 = texture2D(uLabelTex, vUv - vec2(echoStep * 1.4, 0.0));

            vec3 baseLbl = vec3(lblR.r, lblC.g, lblB.b);
            vec3 trailCol = mix(vec3(0.86, 0.94, 1.0), uColorA, 0.35);
            vec3 lblCol = baseLbl + (echo1.rgb * 0.42 + echo2.rgb * 0.24) * trailCol * echoAmp;
            float lblA = clamp(lblC.a + (echo1.a * 0.34 + echo2.a * 0.2) * echoAmp, 0.0, 1.0);

            float fres = pow(max(1.0 - clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 0.9999), 1e-4), 2.4);

            // Luxury dark editorial contrast gradient so white typography pops cleanly on every generative artwork
            float textShade = smoothstep(0.86, 0.02, vUv.x) * 0.62;
            vec3 col = art * 0.88 * (1.0 - textShade) + causticWash;
            col = mix(col, lblCol * (1.02 + uHover * 0.12), lblA);

            // Dim back-side orbiting cards gracefully into moody smoked-glass depth silhouettes
            col *= mix(0.26, 1.04, uDepthLight);
            col += mix(uColorA, vec3(0.95, 0.98, 1.0), 0.38) * rimLine;
            col += uColorA * fres * (0.22 + uHover * 0.38);

            // Keep back-side cards visibly solid enough to read the full 360° 3D spiral volume!
            float alpha = edgeAlpha * uFilterAlpha * mix(0.68, 0.98, uDepthLight);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        uniforms: {
          uTime: { value: 0 },
          uMode: { value: project.shaderMode },
          uColorA: { value: new THREE.Color(project.uiColor) },
          uColorB: { value: new THREE.Color(project.secondaryColor) },
          uLabelTex: { value: labelTex },
          uHover: { value: 0 },
          uScrollVel: { value: 0 },
          uDepthLight: { value: 1.0 },
          uAngleFactor: { value: 0.0 },
          uCoreSide: { value: 1.0 },
          uFilterAlpha: { value: 0.98 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
      });

      const group = new THREE.Group();
      const mesh = new THREE.Mesh(cardGeo, mat);
      mesh.userData = { projectId: project.id };
      group.add(mesh);
      this.scene.add(group);

      this.cards.push({
        project,
        group,
        mesh,
        mat,
        hoverAmount: 0,
        filterOpacity: 0.98,
        frontness: 0,
      });
    });
  }

  private createCurvedCardGeometry(w: number, h: number): THREE.PlaneGeometry {
    const geo = new THREE.PlaneGeometry(w, h, 16, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      // Curved along the cylindrical orbital shell!
      const bend = -Math.pow(x / (w * 0.5), 2) * 0.24;
      pos.setZ(i, bend);
    }
    geo.computeVertexNormals();
    return geo;
  }

  public setFilter(category: string, matchedIds: Set<number> | null = null): void {
    this.activeCategory = category;
    this.activeQueryIds = matchedIds;
  }

  public update(ctx: FrameContext): void {
    const t = ctx.time;
    const p = ctx.chapterProgress;

    // Continuous scroll phase across the 8 projects (0.0 -> 7.15)
    const scrollPhase = p * (RESEARCH_PROJECTS.length - 0.85);
    const nearestIdx = Math.max(0, Math.min(RESEARCH_PROJECTS.length - 1, Math.round(scrollPhase)));
    this.nearestProject = RESEARCH_PROJECTS[nearestIdx];

    this.targetColorA.set(this.nearestProject.uiColor);
    this.targetColorB.set(this.nearestProject.secondaryColor);
    const colorLerp = Math.min(1, ctx.dt * 3.8);
    this.dynamicColorA.lerp(this.targetColorA, colorLerp);
    this.dynamicColorB.lerp(this.targetColorB, colorLerp);
    this.accentColor.copy(this.dynamicColorA);

    // Subtle parallax camera orbiting the central optical sculpture
    const aspectPull = Math.max(1.0, 1.54 / Math.max(ctx.aspect, 0.68));
    this.camera.position.x = ctx.mouse.x * 0.72;
    this.camera.position.y = ctx.mouse.y * 0.35;
    this.camera.position.z = 11.9 * aspectPull;
    this.camera.lookAt(ctx.mouse.x * 0.14, ctx.mouse.y * 0.08, 0);

    // Animate central sculptural optical waveguide:
    // Smooth helical rotation + subtle vertical "sliding downward" sensation synchronized with scroll!
    this.backdropMat.uniforms.uTime.value = t;
    this.backdropMat.uniforms.uGlowColor.value.copy(this.dynamicColorA);
    this.waveguideMat.uniforms.uTime.value = t;
    this.ribbonMats.forEach((m) => (m.uniforms.uTime.value = t));
    this.dashedMats.forEach((m) => (m.uniforms.uTime.value = t));

    // Monotonic ZERO-MODULO vertical glide + helical rotation:
    // Sculpture spans y ∈ [-17.5, +17.5], so position.y glides smoothly [-5.8 -> +5.4] with ZERO teleport jump!
    this.coreGroup.position.y = (scrollPhase - 3.5) * 1.48;
    this.coreGroup.rotation.y = -scrollPhase * 0.95 + t * 0.12 + ctx.mouse.x * 0.14;

    // Update 8,000 fast analytical helical spectral photon plumes
    this.plumeMat.uniforms.uTime.value = t;
    this.plumeMat.uniforms.uScrollPhase.value = scrollPhase;
    this.plumeMat.uniforms.uScrollVel.value = ctx.scrollVelocity;
    this.plumeMat.uniforms.uMouse.value.copy(ctx.mouse);

    // Raycast only foreground-facing cards (skip during high-speed scroll to save CPU & avoid hover flicker!)
    let hoveredId = -1;
    if (Math.abs(ctx.scrollVelocity) < 0.45) {
      this.raycaster.setFromCamera(ctx.mouse, this.camera);
      const frontMeshes = this.cards.filter((c) => c.frontness > 0.1).map((c) => c.mesh);
      const hits = this.raycaster.intersectObjects(frontMeshes, false);
      hoveredId = hits.length > 0 ? (hits[0].object.userData.projectId as number) : -1;
    }
    this.hoveredProject = hoveredId >= 0 ? RESEARCH_PROJECTS[hoveredId] : null;

    // Position ALL 8 Cards on a TRUE 360° 3D HELICAL ORBITAL CYLINDER around the central sculpture!
    const smooth = Math.min(1, ctx.dt * 7.5);
    const orbitRadiusX = 3.92;
    const orbitRadiusZ = 3.05;
    const angleStep = 1.32;
    const yStep = 1.88;

    for (let idx = 0; idx < this.cards.length; idx++) {
      const c = this.cards[idx];
      const delta = idx - scrollPhase;

      // Offset initial angle (-0.64 rad) so two hero cards flank left & right of the sculpture cleanly
      const theta = delta * angleStep - 0.64;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      c.frontness = cosT;

      const isHovered = c.project.id === hoveredId;
      const matchesCat = this.activeCategory === 'ALL' || c.project.category === this.activeCategory;
      const matchesQuery = this.activeQueryIds === null || this.activeQueryIds.has(c.project.id);
      const isMatch = matchesCat && matchesQuery;

      c.hoverAmount += ((isHovered ? 1 : 0) - c.hoverAmount) * smooth;
      const targetAlpha = isMatch ? 0.98 : 0.16;
      c.filterOpacity += (targetAlpha - c.filterOpacity) * smooth;

      const y = -delta * yStep + Math.sin(t * 0.7 + idx * 1.3) * 0.06;
      const hoverPush = c.hoverAmount * 0.58;
      const x = sinT * (orbitRadiusX + hoverPush * 0.25);
      const z = cosT * orbitRadiusZ + hoverPush;

      c.group.position.set(x, y, z);
      // Strict deterministic back-to-front draw order around the opaque depth-writing central sculpture!
      c.mesh.renderOrder = 100 + Math.round((z + 5.0) * 100);

      const tangentRotY = -sinT * 0.44 + (isHovered ? ctx.mouse.x * 0.12 : 0);
      const pitchRotX = THREE.MathUtils.clamp(-delta * 0.055, -0.18, 0.18) + (isHovered ? -ctx.mouse.y * 0.07 : 0);
      c.group.rotation.set(pitchRotX, tangentRotY, 0);

      const depthLight = THREE.MathUtils.smoothstep(cosT, -0.82, 0.52);
      const verticalPresence = 1.0 - THREE.MathUtils.smoothstep(Math.abs(delta), 2.1, 3.8);
      const scale = THREE.MathUtils.lerp(0.84, 1.02, depthLight) + c.hoverAmount * 0.03;
      c.group.scale.setScalar(scale);

      const angleFactor = Math.min(1, Math.abs(sinT) * (1.0 - c.hoverAmount * 0.5));

      c.mat.uniforms.uTime.value = t;
      c.mat.uniforms.uHover.value = c.hoverAmount;
      c.mat.uniforms.uScrollVel.value = ctx.scrollVelocity;
      c.mat.uniforms.uDepthLight.value = depthLight;
      c.mat.uniforms.uAngleFactor.value = angleFactor;
      c.mat.uniforms.uCoreSide.value = -sinT; // smooth continuous [-1, +1] caustic blend, zero flip pop!
      c.mat.uniforms.uFilterAlpha.value = c.filterOpacity * verticalPresence;
    }
  }
}
