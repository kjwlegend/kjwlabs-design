import * as THREE from 'three';
import { FXScene, FrameContext } from '../engine/FXScene';
import {
  createBackdropMaterial,
  createDashedLightArc,
  createHexBevelFrameGeometry,
  createHexPrismGlassMaterial,
  createPhotonCrystal,
  createPrismEdgeMesh,
} from './geometryHelpers';

/**
 * Chapter 4 (index 3): 04 // INTERFERENCE — Hexagonal Optical Interferometer & Neural Wavefront (240vh)
 *
 * Completely Rebuilt Around LIGHT + Hexagonal Optics (Zero heavy industrial cage!):
 * - The vertical Coherent Photonic Beam from Chapter 3 enters straight into a suspended
 *   dual-plane Beveled Hexagonal Optical Resonator
 * - Inside the resonator, light waves interfere across a 3D geodesic neural circuit lattice
 *   centered on a glowing Diamond Photon Core, surrounded by sweeping dashed photonic orbits
 * - Below: an authentic 2-source Optical Wave-Interference Caustic Floor shimmering in
 *   emerald-cyan & sapphire-violet, smoothly handing off into Chapter 5's Hexagonal Diffraction Array!
 */
export class Chapter4Chamber extends FXScene {
  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly incomingBeamMat: THREE.ShaderMaterial;
  private readonly resonatorGroup = new THREE.Group();
  private readonly hexRingMat: THREE.ShaderMaterial;
  private readonly upperRing: THREE.Group;
  private readonly lowerRing: THREE.Group;
  private readonly circuitGroup = new THREE.Group();
  private readonly synapseMat: THREE.ShaderMaterial;
  private readonly nodeMat: THREE.ShaderMaterial;
  private readonly photon: { group: THREE.Group; mat: THREE.ShaderMaterial };
  private readonly waveRings: THREE.Mesh[] = [];
  private readonly orbitArcs: { mat: THREE.ShaderMaterial }[] = [];
  private readonly floorMat: THREE.ShaderMaterial;

  constructor() {
    super(35, 0.1, 120);
    this.accentColor.set('#4fd1ff');
    this.camera.position.set(0, 0.65, 10.6);

    // 1. Deep Optical Navy-Obsidian Sanctuary Backdrop
    this.backdropMat = createBackdropMaterial('#051224', '#010308', '#3fb8e8');
    this.backdropMat.uniforms.uGlowPos.value.set(0.5, 0.54);
    this.backdropMat.uniforms.uIntensity.value = 0.2;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(60, 38), this.backdropMat);
    bg.position.set(0, 0, -18);
    this.scene.add(bg);

    // 2. Incoming Vertical Coherent Light Beam (direct visual continuation from Chapter 3!)
    this.incomingBeamMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          float cx = abs(vUv.x - 0.5);
          float core = exp(-cx * 60.0);
          float halo = exp(-cx * 14.0) * 0.36;
          float pulse = 0.8 + 0.2 * sin(vUv.y * 22.0 + uTime * 2.8);
          vec3 col = mix(vec3(0.32, 0.9, 0.8), vec3(0.48, 0.55, 1.0), vUv.y);
          float fade = smoothstep(0.0, 0.22, vUv.y);
          float a = (core + halo) * fade * pulse * 0.92;
          gl_FragColor = vec4(col * a * 1.4, a);
        }
      `,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const inBeam = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 10.0), this.incomingBeamMat);
    inBeam.position.set(0, 4.9, -0.2);
    this.scene.add(inBeam);

    // 3. Suspended Dual-Plane Beveled Hexagonal Optical Resonator
    this.hexRingMat = createHexPrismGlassMaterial({
      paletteMode: 'incidence',
      opacity: 0.88,
    });
    this.hexRingMat.uniforms.uHasBg.value = 0.0;

    const ringGeo = createHexBevelFrameGeometry(2.45, 2.05, 0.36);

    this.upperRing = new THREE.Group();
    this.upperRing.add(
      new THREE.Mesh(ringGeo, this.hexRingMat),
      createPrismEdgeMesh(ringGeo, '#7ef7e6', 0.55)
    );
    this.upperRing.rotation.x = Math.PI * 0.5;
    this.upperRing.position.y = 1.95;

    this.lowerRing = new THREE.Group();
    this.lowerRing.add(
      new THREE.Mesh(ringGeo, this.hexRingMat),
      createPrismEdgeMesh(ringGeo, '#8b84ff', 0.52)
    );
    this.lowerRing.rotation.x = Math.PI * 0.5;
    this.lowerRing.position.y = -1.35;

    // Six hairline vertical optical laser pillars linking upper & lower hexagonal resonator rings
    const vertStruts: number[] = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.5 + (i * Math.PI) / 3;
      const rx = Math.cos(a) * 2.25;
      const rz = Math.sin(a) * 2.25;
      vertStruts.push(rx, 1.95, rz, rx, -1.35, rz);
    }
    const strutGeo = new THREE.BufferGeometry();
    strutGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertStruts, 3));
    const struts = new THREE.LineSegments(
      strutGeo,
      new THREE.LineDashedMaterial({
        color: '#6ce6ff',
        dashSize: 0.14,
        gapSize: 0.12,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
      })
    );
    struts.computeLineDistances();

    this.resonatorGroup.add(this.upperRing, this.lowerRing, struts);

    // 3 Sweeping Dashed Photonic Wavefront Orbits circling the interferometer!
    for (let k = 0; k < 3; k++) {
      const pts: THREE.Vector3[] = [];
      const rad = 2.75 + k * 0.55;
      const tilt = (k - 1) * 0.38;
      for (let s = 0; s <= 24; s++) {
        const a = (s / 24) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(
            Math.cos(a) * rad,
            0.3 + Math.sin(a) * rad * Math.sin(tilt),
            Math.sin(a) * rad * Math.cos(tilt)
          )
        );
      }
      const arc = createDashedLightArc(pts, {
        radius: 0.012,
        colorA: k % 2 === 0 ? '#50e3c2' : '#4fd1ff',
        colorB: '#8578ff',
        speed: 1.1 + k * 0.35,
      });
      arc.mat.uniforms.uOpacity.value = 0.42;
      this.orbitArcs.push({ mat: arc.mat });
      this.resonatorGroup.add(arc.mesh);
    }

    // 3 Expanding Coherent Wave-Interference Rings pulsing gently around equator
    for (let i = 0; i < 3; i++) {
      const wRing = new THREE.Mesh(
        new THREE.RingGeometry(1.75 + i * 0.35, 1.78 + i * 0.35, 6), // hexagonal optical wavefronts!
        new THREE.MeshBasicMaterial({
          color: i === 1 ? '#50e3c2' : '#65b8ff',
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      wRing.rotation.x = Math.PI * 0.5;
      wRing.position.y = 0.3;
      this.waveRings.push(wRing);
      this.resonatorGroup.add(wRing);
    }

    this.scene.add(this.resonatorGroup);

    // 4. Centerpiece: 3D Neural Optical Interference Lattice + Central Diamond Photon Core
    const nodePositions: THREE.Vector3[] = [];
    const shellRadii = [0.72, 1.24, 1.62];
    const shellCounts = [18, 42, 66];
    shellRadii.forEach((radius, sIdx) => {
      const n = shellCounts[sIdx];
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / (n - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = golden * i + sIdx * 1.2;
        nodePositions.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius));
      }
    });

    const lineVerts: number[] = [];
    const linePhase: number[] = [];
    for (let i = 0; i < nodePositions.length; i++) {
      for (let j = i + 1; j < nodePositions.length; j++) {
        const d = nodePositions[i].distanceTo(nodePositions[j]);
        if (d > 0.36 && d < 0.88) {
          lineVerts.push(
            nodePositions[i].x, nodePositions[i].y, nodePositions[i].z,
            nodePositions[j].x, nodePositions[j].y, nodePositions[j].z
          );
          const ph = (i * 0.37 + j * 0.19) % 1.0;
          linePhase.push(ph, ph + 0.35);
        }
      }
    }

    const synGeo = new THREE.BufferGeometry();
    synGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    synGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(linePhase, 1));

    this.synapseMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aPhase;
        varying float vPhase;
        varying float vRad;
        void main() {
          vPhase = aPhase;
          vRad = length(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        varying float vPhase;
        varying float vRad;
        void main() {
          float pulse = smoothstep(0.52, 1.0, sin(vPhase * 12.0 - uTime * 2.5) * 0.5 + 0.5);
          // Emerald-teal core -> Sapphire -> Amethyst outer harmonic interference!
          vec3 base = mix(vec3(0.32, 0.92, 0.78), vec3(0.52, 0.5, 0.98), smoothstep(0.6, 1.65, vRad));
          vec3 col = base * (0.28 + pulse * 1.15);
          gl_FragColor = vec4(col, 0.22 + pulse * 0.56);
        }
      `,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.circuitGroup.add(new THREE.LineSegments(synGeo, this.synapseMat));

    const nodeVerts = new Float32Array(nodePositions.length * 3);
    const nodeSeeds = new Float32Array(nodePositions.length);
    nodePositions.forEach((v, i) => {
      nodeVerts[i * 3] = v.x;
      nodeVerts[i * 3 + 1] = v.y;
      nodeVerts[i * 3 + 2] = v.z;
      nodeSeeds[i] = i / nodePositions.length;
    });
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodeVerts, 3));
    nodeGeo.setAttribute('aSeed', new THREE.BufferAttribute(nodeSeeds, 1));

    this.nodeMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vGlow;
        varying float vSeed;
        void main() {
          vSeed = aSeed;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float pulse = 0.65 + 0.35 * sin(uTime * 2.4 + aSeed * 18.0);
          vGlow = pulse;
          gl_PointSize = (5.5 + pulse * 4.5) * (10.0 / max(-mv.z, 1.0));
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying float vGlow;
        varying float vSeed;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = smoothstep(0.22, 0.0, d);
          float halo = smoothstep(0.5, 0.05, d);
          vec3 col = mix(vec3(0.35, 0.94, 0.82), vec3(0.55, 0.52, 1.0), vSeed);
          col += vec3(0.65) * core;
          gl_FragColor = vec4(col, halo * vGlow * 0.92);
        }
      `,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.circuitGroup.add(new THREE.Points(nodeGeo, this.nodeMat));

    // Glowing Faceted Diamond Photon Core right inside the neural interference center!
    this.photon = createPhotonCrystal();
    this.photon.group.scale.setScalar(1.1);
    this.circuitGroup.add(this.photon.group);

    this.circuitGroup.position.set(0, 0.3, 0);
    this.scene.add(this.circuitGroup);

    // 5. Optical Wave-Interference Mirror Floor (2-source constructive/destructive wave pattern!)
    this.floorMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vWorldPos;
        uniform float uTime;
        void main() {
          vec2 p = vWorldPos.xz;
          float r = length(p);
          // True 2-source coherent wave interference rings!
          vec2 s1 = vec2(-1.45, 0.35);
          vec2 s2 = vec2( 1.45, -0.35);
          float w1 = sin(length(p - s1) * 5.5 - uTime * 2.1);
          float w2 = sin(length(p - s2) * 5.5 - uTime * 2.1);
          float interf = pow(max((w1 + w2) * 0.5, 0.0), 2.4);
          float centerWave = pow(max(sin(r * 4.2 - uTime * 1.8) * 0.5 + 0.5, 0.0), 3.0);

          float mask = exp(-r * 0.34);
          vec3 col = vec3(0.01, 0.02, 0.042);
          col += mix(vec3(0.24, 0.88, 0.78), vec3(0.46, 0.52, 0.98), clamp(p.x * 0.25 + 0.5, 0.0, 1.0))
                 * (interf * 0.72 + centerWave * 0.32) * mask;
          col += vec3(0.85, 0.98, 1.0) * pow(max(interf, 1e-4), 3.0) * mask * 0.45;

          gl_FragColor = vec4(col, smoothstep(13.5, 1.8, r));
        }
      `,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), this.floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.set(0, -2.55, 0);
    this.scene.add(floor);
  }

  public update(ctx: FrameContext): void {
    const t = ctx.time;
    const p = ctx.chapterProgress;

    this.backdropMat.uniforms.uTime.value = t;
    this.incomingBeamMat.uniforms.uTime.value = t;
    this.hexRingMat.uniforms.uTime.value = t;
    this.synapseMat.uniforms.uTime.value = t;
    this.nodeMat.uniforms.uTime.value = t;
    this.photon.mat.uniforms.uTime.value = t;
    this.floorMat.uniforms.uTime.value = t;
    this.orbitArcs.forEach((a) => (a.mat.uniforms.uTime.value = t));

    this.upperRing.rotation.z = t * 0.14;
    this.lowerRing.rotation.z = -t * 0.14;

    // Pulse expanding hexagonal optical wavefronts
    this.waveRings.forEach((ring, i) => {
      const phase = (t * 0.32 + i / 3) % 1;
      const sc = 0.65 + phase * 1.15;
      ring.scale.setScalar(sc);
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.sin(phase * Math.PI) * 0.32;
    });

    this.circuitGroup.rotation.y = t * 0.2 + p * 1.1 + ctx.mouse.x * 0.32;
    this.circuitGroup.rotation.x = Math.sin(t * 0.26) * 0.12 - ctx.mouse.y * 0.2;
    this.photon.group.rotation.y = -t * 0.9;
    this.photon.group.rotation.x = t * 0.55;

    const aspectPull = Math.max(1.0, 1.48 / Math.max(ctx.aspect, 0.68));
    this.camera.position.x = ctx.mouse.x * 0.55;
    this.camera.position.y = THREE.MathUtils.lerp(0.65, -0.45, p) + ctx.mouse.y * 0.22;
    this.camera.position.z = THREE.MathUtils.lerp(10.6, 9.5, p) * aspectPull;
    this.camera.lookAt(0, THREE.MathUtils.lerp(0.25, -0.15, p), 0);
  }
}
