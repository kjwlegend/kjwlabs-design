import * as THREE from 'three';
import { GLSL_NOISE, GLSL_OPTICS } from '../shaders/common';

/**
 * Generates vertices for a point-top regular hexagon at radius r and z-plane z.
 */
function hexRingPts(r: number, z: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    // Point-top regular hexagon: 90°, 150°, 210°, 270°, 330°, 30°
    const a = Math.PI * 0.5 + (i * Math.PI) / 3;
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z));
  }
  return pts;
}

/**
 * Builds KJW Labs' signature Beveled Hollow Hexagonal Optical Prism Frame Geometry!
 *
 * Non-indexed sharp-faceted construction with 6 distinct mitered crystal sectors (`aFacetId 0..5`)
 * and face-role tag (`aFaceRole`: 0 = angled front bevel, 1 = outer side rim, 2 = inner aperture wall, 3 = rear bevel).
 * Every corner seam is razor-sharp like precision ground BK7 optical crystal!
 */
export function createHexBevelFrameGeometry(
  outerR = 2.15,
  innerR = 1.54,
  depth = 0.92
): THREE.BufferGeometry {
  const zFrontOuter = depth * 0.14;
  const zFrontInner = depth * 0.44; // proud chamfered front aperture rim!
  const zBackOuter = -depth * 0.42;
  const zBackInner = -depth * 0.56;

  const frontOut = hexRingPts(outerR, zFrontOuter);
  const frontIn = hexRingPts(innerR, zFrontInner);
  const backOut = hexRingPts(outerR, zBackOuter);
  const backIn = hexRingPts(innerR, zBackInner);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const facetIds: number[] = [];
  const faceRoles: number[] = [];

  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const norm = new THREE.Vector3();

  function pushQuad(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
    facetId: number,
    role: number
  ): void {
    e1.subVectors(p1, p0);
    e2.subVectors(p2, p0);
    norm.crossVectors(e1, e2).normalize();

    // Tri 1: p0, p1, p2
    const verts = [p0, p1, p2, p0, p2, p3];
    const qUvs = [
      [0, 0], [1, 0], [1, 1],
      [0, 0], [1, 1], [0, 1],
    ];
    for (let k = 0; k < 6; k++) {
      positions.push(verts[k].x, verts[k].y, verts[k].z);
      normals.push(norm.x, norm.y, norm.z);
      uvs.push(qUvs[k][0], qUvs[k][1]);
      facetIds.push(facetId);
      faceRoles.push(role);
    }
  }

  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6;
    // 0: Front beveled crystal trapezoid (angled outward from proud inner rim to outer edge)
    pushQuad(frontOut[i], frontOut[next], frontIn[next], frontIn[i], i, 0);
    // 1: Outer perimeter polished side wall
    pushQuad(backOut[i], backOut[next], frontOut[next], frontOut[i], i, 1);
    // 2: Inner dark aperture wall leading into optical tunnel
    pushQuad(frontIn[i], frontIn[next], backIn[next], backIn[i], i, 2);
    // 3: Rear beveled rim
    pushQuad(backIn[i], backIn[next], backOut[next], backOut[i], i, 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aFacetId', new THREE.Float32BufferAttribute(facetIds, 1));
  geo.setAttribute('aFaceRole', new THREE.Float32BufferAttribute(faceRoles, 1));
  return geo;
}

/**
 * Multi-Facet Frosted & Refractive Crystal Bevel Shader for KJW Labs' Hollow Hexagonal Prism!
 *
 * Signature chromatic glass palette (emerald-teal left bevels -> sapphire-cobalt upper right
 * -> amethyst-violet lower right), with subtle frosted sheen, sharp bevel edge luminance,
 * and real background-capture chromatic refraction!
 */
export function createHexPrismGlassMaterial(options?: {
  paletteMode?: 'incidence' | 'coherence';
  refraction?: number;
  dispersion?: number;
  opacity?: number;
}): THREE.ShaderMaterial {
  const isCoherence = options?.paletteMode === 'coherence';
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aFacetId;
      attribute float aFaceRole;

      varying vec3 vNormal;
      varying vec3 vViewNormal;
      varying vec3 vWorldPos;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying float vFacetId;
      varying float vFaceRole;

      void main() {
        vUv = uv;
        vFacetId = aFacetId;
        vFaceRole = aFaceRole;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vViewNormal;
      varying vec3 vWorldPos;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying float vFacetId;
      varying float vFaceRole;

      uniform sampler2D tBackground;
      uniform float uHasBg;
      uniform vec2 uResolution;
      uniform float uTime;
      uniform float uRefraction;
      uniform float uDispersion;
      uniform float uCoherence; // 0 = Emerald/Sapphire/Violet (Ch1), 1 = Violet/Cyan/Amber-Gold (Ch6)
      uniform float uOpacity;

      ${GLSL_NOISE}

      void main() {
        vec3 N = normalize(vNormal);
        vec3 VN = normalize(vViewNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 0.9999);
        float fresnel = pow(max(1.0 - ndotv, 1e-4), 2.3);

        // Assign distinct luxury optical-glass tint per mitered hexagonal facet (0..5)
        // Facet 0: upper-left, 1: left, 2: lower-left, 3: lower-right, 4: right, 5: upper-right
        int fid = int(floor(vFacetId + 0.5));
        vec3 fColA;
        vec3 fColB;

        if (uCoherence < 0.5) {
          // Chapter 1/2 INCIDENCE: Glacial Emerald-Teal (left) -> Sapphire Steel (top-right) -> Amethyst Violet (bottom-right)
          if (fid == 0)      { fColA = vec3(0.32, 0.92, 0.80); fColB = vec3(0.08, 0.34, 0.44); }
          else if (fid == 1) { fColA = vec3(0.42, 0.96, 0.84); fColB = vec3(0.06, 0.38, 0.42); }
          else if (fid == 2) { fColA = vec3(0.56, 0.98, 0.88); fColB = vec3(0.08, 0.42, 0.48); }
          else if (fid == 3) { fColA = vec3(0.54, 0.46, 0.92); fColB = vec3(0.18, 0.16, 0.44); }
          else if (fid == 4) { fColA = vec3(0.46, 0.68, 0.96); fColB = vec3(0.10, 0.22, 0.46); }
          else               { fColA = vec3(0.36, 0.62, 0.88); fColB = vec3(0.08, 0.22, 0.38); }
        } else {
          // Chapter 6 COHERENCE Mirror Twin: Amethyst-Sapphire (left) -> Emerald-Cyan (top) -> Warm Gold-Pearl (right)
          if (fid == 0)      { fColA = vec3(0.54, 0.48, 0.96); fColB = vec3(0.16, 0.16, 0.44); }
          else if (fid == 1) { fColA = vec3(0.42, 0.68, 0.98); fColB = vec3(0.10, 0.22, 0.48); }
          else if (fid == 2) { fColA = vec3(0.32, 0.90, 0.82); fColB = vec3(0.08, 0.34, 0.42); }
          else if (fid == 3) { fColA = vec3(0.98, 0.80, 0.46); fColB = vec3(0.36, 0.24, 0.14); }
          else if (fid == 4) { fColA = vec3(0.96, 0.88, 0.66); fColB = vec3(0.28, 0.28, 0.42); }
          else               { fColA = vec3(0.64, 0.84, 1.00); fColB = vec3(0.14, 0.26, 0.46); }
        }

        // Smooth directional gradient along each trapezoidal bevel face
        float grad = smoothstep(0.0, 1.0, vUv.x * 0.55 + (1.0 - vUv.y) * 0.72);
        vec3 facetTint = mix(fColB, fColA, grad);

        // Diagonal frosted optical glass sheen stripe gliding across facets
        float diag = sin((vUv.x * 2.8 + vUv.y * 2.2) * 3.14159 - uTime * 0.45 + vFacetId * 1.1);
        float sheen = smoothstep(0.55, 0.98, diag) * 0.24;

        // Real background refraction sampling when refractionRT is bound
        vec3 refracted = vec3(0.02, 0.05, 0.1);
        if (uHasBg > 0.5) {
          vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
          vec2 refrVec = VN.xy * uRefraction;
          vec2 uvR = clamp(screenUv - refrVec * (1.0 + uDispersion), 0.002, 0.998);
          vec2 uvG = clamp(screenUv - refrVec, 0.002, 0.998);
          vec2 uvB = clamp(screenUv - refrVec * (1.0 - uDispersion), 0.002, 0.998);
          refracted = vec3(
            texture2D(tBackground, uvR).r,
            texture2D(tBackground, uvG).g,
            texture2D(tBackground, uvB).b
          );
          refracted = clamp(refracted, vec3(0.0), vec3(2.2));
        }

        // Architectural studio key lights
        vec3 L1 = normalize(vec3(-0.7, 0.75, 0.85));
        vec3 L2 = normalize(vec3(0.8, -0.5, 0.65));
        float spec1 = pow(max(dot(N, normalize(L1 + V)), 1e-4), 48.0);
        float spec2 = pow(max(dot(N, normalize(L2 + V)), 1e-4), 28.0);

        // Crisp miter corner & inner/outer bevel edge highlight
        float edgeX = min(vUv.x, 1.0 - vUv.x);
        float edgeY = min(vUv.y, 1.0 - vUv.y);
        float miterEdge = smoothstep(0.032, 0.0, min(edgeX, edgeY));

        // Inner aperture wall (role 2) is dark smoked optical glass so interior tunnel reads deep!
        float roleDarken = vFaceRole > 1.5 && vFaceRole < 2.5 ? 0.32 : 1.0;

        vec3 col = mix(facetTint * 0.72, refracted * 0.92 + facetTint * 0.42, uHasBg * 0.68);
        col *= roleDarken;
        col += facetTint * sheen * roleDarken;
        col += mix(fColA, vec3(0.9, 0.97, 1.0), 0.45) * (fresnel * 0.42 + miterEdge * 0.55) * roleDarken;
        col += vec3(0.95, 0.99, 1.0) * spec1 * 0.65 * roleDarken + fColA * spec2 * 0.35 * roleDarken;

        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.8)), uOpacity);
      }
    `,
    uniforms: {
      tBackground: { value: null },
      uHasBg: { value: 0 },
      uResolution: { value: new THREE.Vector2(1920, 1080) },
      uTime: { value: 0 },
      uRefraction: { value: options?.refraction ?? 0.065 },
      uDispersion: { value: options?.dispersion ?? 0.35 },
      uCoherence: { value: isCoherence ? 1.0 : 0.0 },
      uOpacity: { value: options?.opacity ?? 0.94 },
    },
    transparent: true,
    side: THREE.DoubleSide,
  });
}

/**
 * Builds the Receding Concentric Hexagonal Optical Depth Tunnel inside the hollow hex prism!
 * Includes:
 * - Deep translucent navy-obsidian optical depth plane
 * - 5 nested receding glowing hexagonal wireframe rings
 * - 6 radial vanishing-point dotted/dashed perspective rays connecting front to deepest center
 * - Illuminated translucent center hex core plate
 */
export function createHexOpticalTunnel(options?: {
  innerR?: number;
  depth?: number;
  lineColor?: string;
  coreColor?: string;
}): THREE.Group {
  const group = new THREE.Group();
  const r0 = options?.innerR ?? 1.52;
  const maxD = options?.depth ?? 2.6;
  const lineCol = options?.lineColor ?? '#6ee7ff';
  const coreCol = options?.coreColor ?? '#50e3c2';

  // 1. Flush dark-obsidian optical chamber backing + tapered interior side walls
  // (hermetically seals the hollow aperture at every mouse parallax angle!)
  const backShape = new THREE.Shape();
  hexRingPts(r0 * 1.01, 0).forEach((p, idx) => {
    if (idx === 0) backShape.moveTo(p.x, p.y);
    else backShape.lineTo(p.x, p.y);
  });
  backShape.closePath();
  const backGeo = new THREE.ShapeGeometry(backShape);
  const backMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vPos;
      uniform vec3 uCoreColor;
      void main() {
        float r = length(vPos) / 1.55;
        vec3 col = mix(vec3(0.024, 0.052, 0.11), vec3(0.01, 0.018, 0.045), smoothstep(0.0, 1.0, r));
        col += uCoreColor * exp(-r * 3.0) * 0.14;
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreCol) },
    },
    transparent: true,
    depthWrite: false,
  });
  const backPlane = new THREE.Mesh(backGeo, backMat);
  backPlane.position.z = -0.52;
  backPlane.renderOrder = 0;
  group.add(backPlane);

  // 2. Five receding concentric hexagonal wireframe frames (rendered cleanly over sealed dark backing)
  const levels = 5;
  const ringRadii: number[] = [];
  const ringZ: number[] = [];
  for (let lv = 0; lv < levels; lv++) {
    const f = lv / (levels - 1); // 0 (front) -> 1 (deepest center)
    const r = THREE.MathUtils.lerp(r0 * 0.96, r0 * 0.24, Math.pow(f, 0.92));
    const z = THREE.MathUtils.lerp(0.32, -maxD, f);
    ringRadii.push(r);
    ringZ.push(z);

    const pts = hexRingPts(r, z);
    pts.push(pts[0].clone()); // close loop
    const lGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lMat = new THREE.LineBasicMaterial({
      color: lineCol,
      transparent: true,
      opacity: THREE.MathUtils.lerp(0.46, 0.22, f),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const line = new THREE.Line(lGeo, lMat);
    line.renderOrder = 1;
    group.add(line);
  }

  // 3. Six radial dashed vanishing-point perspective lines from outer inner-hex to deepest center hex
  const frontPts = hexRingPts(ringRadii[0], ringZ[0]);
  const deepPts = hexRingPts(ringRadii[levels - 1], ringZ[levels - 1]);
  const radVerts: number[] = [];
  for (let i = 0; i < 6; i++) {
    radVerts.push(
      frontPts[i].x, frontPts[i].y, frontPts[i].z,
      deepPts[i].x, deepPts[i].y, deepPts[i].z
    );
  }
  const radGeo = new THREE.BufferGeometry();
  radGeo.setAttribute('position', new THREE.Float32BufferAttribute(radVerts, 3));
  const radLine = new THREE.LineSegments(
    radGeo,
    new THREE.LineDashedMaterial({
      color: lineCol,
      dashSize: 0.06,
      gapSize: 0.08,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    })
  );
  radLine.computeLineDistances();
  radLine.renderOrder = 1;
  group.add(radLine);

  // 4. Translucent illuminated innermost hexagon aperture plate
  const centerShape = new THREE.Shape();
  hexRingPts(ringRadii[levels - 1], 0).forEach((p, idx) => {
    if (idx === 0) centerShape.moveTo(p.x, p.y);
    else centerShape.lineTo(p.x, p.y);
  });
  centerShape.closePath();
  const centerPlate = new THREE.Mesh(
    new THREE.ShapeGeometry(centerShape),
    new THREE.MeshBasicMaterial({
      color: coreCol,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    })
  );
  centerPlate.position.z = ringZ[levels - 1];
  centerPlate.renderOrder = 1;
  group.add(centerPlate);

  return group;
}

/**
 * Builds the glowing Faceted Diamond Photon Crystal that glides inside the Hexagonal Chamber!
 * Catches brilliant emerald-cyan-white faceted reflections & casts a soft volumetric halo.
 */
export function createPhotonCrystal(): { group: THREE.Group; mat: THREE.ShaderMaterial } {
  const group = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.34, 0);
  // Subtle elongated diamond-prism proportions
  geo.scale(0.95, 1.05, 0.95);

  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 0.9999);
        vec3 L = normalize(vec3(-0.6, 0.85, 0.9));
        float diff = clamp(dot(N, L), 0.0, 1.0);
        float spec = pow(max(dot(N, normalize(L + V)), 1e-4), 32.0);
        float fres = pow(max(1.0 - ndotv, 1e-4), 2.0);

        vec3 col = mix(uColorB, uColorA, diff * 0.75 + 0.25);
        col += vec3(0.92, 1.0, 0.98) * (spec * 0.95 + fres * 0.45);
        gl_FragColor = vec4(col * 1.28, 1.0);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color('#7cfce3') },
      uColorB: { value: new THREE.Color('#22a8b8') },
    },
  });

  const crystal = new THREE.Mesh(geo, mat);
  group.add(crystal);

  // Soft volumetric glow halo around the photon crystal
  const haloMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec3 uGlowColor;
      void main() {
        float r = length(vUv - 0.5);
        float g = exp(-r * 7.2) * smoothstep(0.5, 0.04, r);
        gl_FragColor = vec4(uGlowColor * g * 1.35, g * 0.82);
      }
    `,
    uniforms: { uGlowColor: { value: new THREE.Color('#5efce0') } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), haloMat);
  halo.position.z = -0.15;
  group.add(halo);

  return { group, mat };
}

/**
 * Animated Sweeping Dashed Photonic Light Trajectory Tube (cyan -> cobalt -> violet dashes).
 * Pierces gracefully through the Hexagonal Optical Chamber just like a guided photon beam!
 */
export function createDashedLightArc(
  points: THREE.Vector3[],
  options?: { radius?: number; colorA?: string; colorB?: string; speed?: number }
): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 140, options?.radius ?? 0.018, 8, false);

  const mat = new THREE.ShaderMaterial({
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
      uniform float uSpeed;
      uniform float uOpacity;

      void main() {
        float s = vUv.x * 34.0 - uTime * uSpeed;
        float dash = smoothstep(0.28, 0.36, fract(s)) * smoothstep(0.92, 0.84, fract(s));
        float pulse = 0.72 + 0.28 * sin(vUv.x * 8.0 - uTime * 2.0);
        float ends = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);

        vec3 col = mix(uColorA, uColorB, vUv.x);
        col += vec3(0.65, 0.9, 1.0) * smoothstep(0.55, 0.65, fract(s)) * 0.45;
        float alpha = (dash * 0.92 + 0.08) * ends * pulse * uOpacity;
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(options?.colorA ?? '#48e5ff') },
      uColorB: { value: new THREE.Color(options?.colorB ?? '#7c6eff') },
      uSpeed: { value: options?.speed ?? 1.65 },
      uOpacity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return { mesh: new THREE.Mesh(geo, mat), mat, curve };
}

/**
 * Builds crisp miter edge highlights for any faceted optical geometry.
 */
export function createPrismEdgeMesh(
  geo: THREE.BufferGeometry,
  color = '#a8ecff',
  opacity = 0.42
): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(geo, 22);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.LineSegments(edges, mat);
}

/**
 * Machined dark-titanium optical hardware material (gimbal rings, frames, struts).
 */
export function createOpticalPrismMaterial(options?: {
  tintA?: string;
  tintB?: string;
  pulse?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform vec3 uTintA;
      uniform vec3 uTintB;
      uniform float uPulse;
      uniform float uOpacity;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 0.9999);
        float fres = pow(max(1.0 - ndotv, 1e-4), 2.8);
        vec3 L1 = normalize(vec3(-0.6, 0.85, 0.75));
        float spec1 = pow(max(dot(N, normalize(L1 + V)), 1e-4), 52.0);
        vec3 col = vec3(0.025, 0.04, 0.07) * (0.65 + ndotv * 0.55);
        col += mix(uTintA, uTintB, 0.45) * fres * (0.85 + 0.3 * uPulse);
        col += vec3(0.92, 0.98, 1.0) * spec1 * 1.1;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uTintA: { value: new THREE.Color(options?.tintA ?? '#50e3c2') },
      uTintB: { value: new THREE.Color(options?.tintB ?? '#7c88ff') },
      uPulse: { value: options?.pulse ?? 0.6 },
      uOpacity: { value: 1.0 },
    },
    transparent: true,
  });
}

/**
 * Generates an ultra-crisp high-DPI CanvasTexture for WebGL spatial typography.
 */
export function createSpatialTextTexture(options: {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, options.width, options.height);
  options.draw(ctx, options.width, options.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates an atmospheric architectural darkroom backdrop with subtle depth aurora.
 */
export function createBackdropMaterial(colorTop: string, colorBottom: string, glowColor: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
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
      uniform vec3 uColorTop;
      uniform vec3 uColorBottom;
      uniform vec3 uGlowColor;
      uniform vec2 uGlowPos;
      uniform float uIntensity;

      ${GLSL_NOISE}

      void main() {
        vec3 col = mix(uColorBottom, uColorTop, smoothstep(0.0, 1.0, vUv.y));
        float d = distance(vUv, uGlowPos);
        float n = snoise(vec3(vUv * 2.2, uTime * 0.06)) * 0.5 + 0.5;
        float aurora = exp(-d * 2.6) * (0.72 + 0.28 * n);
        col += uGlowColor * aurora * uIntensity;
        // Subtle fine architectural vertical optical grid hint in far background
        float vLine = smoothstep(0.0025, 0.0, abs(vUv.x - 0.5)) * 0.035;
        col += uGlowColor * vLine;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uColorTop: { value: new THREE.Color(colorTop) },
      uColorBottom: { value: new THREE.Color(colorBottom) },
      uGlowColor: { value: new THREE.Color(glowColor) },
      uGlowPos: { value: new THREE.Vector2(0.5, 0.52) },
      uIntensity: { value: 0.22 },
    },
    depthWrite: false,
  });
}

export { GLSL_OPTICS };
