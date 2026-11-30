import * as THREE from 'three';
import { FXScene, FrameContext } from '../engine/FXScene';
import { RESEARCH_PROJECTS, ResearchProject } from '../data/research';
import { GLSL_OPTICS } from '../shaders/common';
import { RESEARCH_ARTWORK_GLSL } from '../shaders/researchArtwork';

/**
 * Dedicated 3D Optical Chamber Scene displayed seamlessly when opening any
 * KJW Labs Research Experiment Detail overlay.
 *
 * Features a dark brushed-anodized corrugated reflective enclosure illuminated
 * by the active project's dynamic theme palette + a live framed 3D shader screen
 * positioned cleanly in the right-hand viewport frame.
 */
export class DetailChamberScene extends FXScene {
  private readonly wallMat: THREE.ShaderMaterial;
  private readonly screenMat: THREE.ShaderMaterial;
  private readonly screenMesh: THREE.Mesh;
  public currentProject: ResearchProject = RESEARCH_PROJECTS[0];

  constructor() {
    super(34, 0.1, 80);
    this.camera.position.set(0, 0, 9.0);

    // 1. Dark Brushed-Anodized Reflective Chamber Backdrop
    this.wallMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec2 uMouse;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          // Ultra-fine dark brushed-anodized titanium micro-grain (luxury hardware darkroom)
          float ridges = sin(vUv.y * 920.0) * 0.5 + 0.5;
          float sheen = sin(vUv.y * 140.0 + sin(vUv.x * 8.0) * 1.4) * 0.5 + 0.5;
          float metal = 0.55 + ridges * 0.25 + sheen * 0.2;

          // Specular reflection column bouncing light from the framed screen
          vec2 lightCenter = vec2(0.62 + uMouse.x * 0.08, 0.5 + uMouse.y * 0.06);
          float d = length((vUv - lightCenter) * vec2(1.25, 0.9));
          float refl = exp(-d * 3.1) * metal;

          vec3 base = vec3(0.01, 0.012, 0.02) * metal;
          vec3 col = base + mix(uColorA, uColorB, vUv.x) * refl * 0.28;
          // Subtle top-left ambient key glow
          col += uColorB * exp(-length(vUv - vec2(0.06, 0.82)) * 2.8) * 0.16;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color('#4fd1ff') },
        uColorB: { value: new THREE.Color('#3b82f6') },
        uMouse: { value: new THREE.Vector2() },
      },
      depthWrite: false,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), this.wallMat);
    wall.position.set(0, 0, -6);
    this.scene.add(wall);

    // 2. Live Interactive Chamfered Optical Artifact Viewport Screen
    this.screenMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform int uMode;
        uniform vec3 uColorA;
        uniform vec3 uColorB;

        ${GLSL_OPTICS}
        ${RESEARCH_ARTWORK_GLSL}

        void main() {
          vec2 c = vUv - 0.5;
          float sdf = sdRoundedBox(c, vec2(0.494, 0.49), 0.03);
          if (sdf > 0.002) discard;

          vec3 art = renderResearchArt(vUv, uTime, uMode, uColorA, uColorB, 0.75);
          float rim = smoothstep(0.012, 0.001, abs(sdf));
          vec3 col = art * 1.1 + mix(uColorA, vec3(1.0), 0.4) * rim * 0.9;
          gl_FragColor = vec4(col, smoothstep(0.002, -0.004, sdf));
        }
      `,
      uniforms: {
        uTime: { value: 0 },
        uMode: { value: 0 },
        uColorA: { value: new THREE.Color('#4fd1ff') },
        uColorB: { value: new THREE.Color('#3b82f6') },
      },
      transparent: true,
    });

    this.screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.15, 3.22), this.screenMat);
    this.screenMesh.position.set(1.45, -0.08, 0);
    this.scene.add(this.screenMesh);
  }

  public setProject(project: ResearchProject): void {
    this.currentProject = project;
    this.accentColor.set(project.uiColor);
    this.wallMat.uniforms.uColorA.value.set(project.uiColor);
    this.wallMat.uniforms.uColorB.value.set(project.secondaryColor);
    this.screenMat.uniforms.uMode.value = project.shaderMode;
    this.screenMat.uniforms.uColorA.value.set(project.uiColor);
    this.screenMat.uniforms.uColorB.value.set(project.secondaryColor);
  }

  public update(ctx: FrameContext): void {
    this.wallMat.uniforms.uTime.value = ctx.time;
    this.wallMat.uniforms.uMouse.value.copy(ctx.mouse);
    this.screenMat.uniforms.uTime.value = ctx.time;

    // Responsive screen placement matching desktop 2-column DetailOverlay grid
    const isNarrow = ctx.aspect < 1.15;
    this.screenMesh.position.x = isNarrow ? 0 : 1.48;
    this.screenMesh.position.y = isNarrow ? -1.1 : -0.1;
    this.screenMesh.scale.setScalar(isNarrow ? 0.68 : 1.0);

    this.screenMesh.rotation.y = -0.05 + ctx.mouse.x * 0.08;
    this.screenMesh.rotation.x = -ctx.mouse.y * 0.05;
    this.camera.position.set(ctx.mouse.x * 0.25, ctx.mouse.y * 0.16, 9.0);
    this.camera.lookAt(0, 0, 0);
  }
}
