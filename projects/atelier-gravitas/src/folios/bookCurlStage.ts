import { soundEngine } from '../audio/soundEngine';
import {
  compileShader,
  createWebGL2Context,
  releaseWebGLContext,
} from '../gl/glUtils';

export type BookPlateMode = 'final' | 'grid' | 'riso';

const BOOK_BACKDROP_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vNdc;
void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.98, 1.0);
}
`;

const BOOK_BACKDROP_FRAG = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 fragColor;

uniform vec2 uResolution;
uniform mat4 uInvProjView;
uniform float uPageW;
uniform float uPageH;
uniform float uProgress; // continuous spread position [0..3]

float sdBox2D(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

void main() {
  // Ray-plane intersection onto Z = 0 book plane
  vec4 pNear = uInvProjView * vec4(vNdc, -1.0, 1.0);
  vec4 pFar  = uInvProjView * vec4(vNdc,  1.0, 1.0);
  vec3 ro = pNear.xyz / max(abs(pNear.w), 1e-5);
  vec3 rd = pFar.xyz / max(abs(pFar.w), 1e-5) - ro;
  float tPlane = -ro.z / (abs(rd.z) > 1e-5 ? rd.z : -1.0);
  vec2 worldXY = ro.xy + rd.xy * tPlane;

  // Archival cotton ground (#FAF8F3)
  vec3 bg = vec3(0.980, 0.973, 0.953);

  // Soft natural daylight contact shadow beneath hardcover board
  vec2 boardSize = vec2(uPageW + 0.036, uPageH * 0.5 + 0.026);
  float dShadow = sdBox2D(worldXY - vec2(0.008, -0.014), boardSize);
  float contactShadow = exp(-max(dShadow, 0.0) * 28.0) * 0.075;
  bg *= (1.0 - contactShadow);

  // Exposed bookbinding linen cover board rim
  float dBoard = sdBox2D(worldXY, boardSize);
  float boardMask = 1.0 - smoothstep(-0.004, 0.004, dBoard);
  vec3 linenBoard = vec3(0.918, 0.896, 0.847); // #EAE4D6
  float linenStroke = 1.0 - smoothstep(0.0, 0.006, abs(dBoard));

  vec3 col = mix(bg, linenBoard, boardMask);
  col = mix(col, vec3(0.75, 0.72, 0.66), linenStroke * 0.65);

  // Left & Right signature stack edge lines (book thickness illusion)
  vec2 blockSize = vec2(uPageW + 0.014, uPageH * 0.5 + 0.005);
  float dBlock = sdBox2D(worldXY, blockSize);
  float blockMask = 1.0 - smoothstep(-0.003, 0.003, dBlock);
  float edgeLines = 0.5 + 0.5 * sin(abs(worldXY.x) * 480.0);
  vec3 pageDeckle = mix(vec3(0.925, 0.912, 0.882), vec3(0.972, 0.964, 0.941), edgeLines);
  col = mix(col, pageDeckle, blockMask);

  // Subtle architectural framing hairline around stage viewport
  vec2 screenUv = vNdc * 0.5 + 0.5;
  float frame = step(0.975, max(abs(screenUv.x - 0.5) * 2.0, abs(screenUv.y - 0.5) * 2.0));
  col = mix(col, vec3(0.84, 0.81, 0.75), frame * 0.12);

  fragColor = vec4(col, 1.0);
}
`;

const BOOK_PAGE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aUv;

uniform mat4 uProjView;
uniform float uPageW;
uniform float uPageH;
uniform float uIsTurning;   // 0 = static base spread, 1 = turning leaf
uniform float uSide;        // For static: -1 = left page, +1 = right page
uniform float uTurn;        // [0..1]
uniform float uCurlBias;    // [-1..1] (+1 bottom corner leads, -1 top corner leads)

out vec2 vUv;
out vec3 vNormal;
out vec3 vWorldPos;

const float PI = 3.14159265359;

vec3 safeNorm3(vec3 v) {
  float l = length(v);
  return l > 1e-5 ? v / l : vec3(0.0, 0.0, 1.0);
}

vec3 evalTurningPage(float u, float v) {
  float cornerOffset = uCurlBias * (0.5 - v);
  float lag = cornerOffset * 0.28 * u * sin(uTurn * PI);
  float tau = clamp(uTurn + lag, 0.0, 1.0);

  float liftEdge = clamp(1.0 - smoothstep(0.0, 0.48, tau), 0.0, 1.0);
  float thetaSpine = PI * smoothstep(0.24, 0.98, tau);
  float tipBase = PI * smoothstep(0.0, 0.62, tau);
  float rollExtra = sin(tau * PI) * (1.0 - tau) * 0.62;
  float thetaTip = min(PI * 1.06, tipBase + rollExtra);

  const int STEPS = 18;
  float ds = (u * uPageW) / float(STEPS);
  float x = 0.0;
  float z = 0.0045;

  for (int i = 0; i < STEPS; i++) {
    float sMid = ((float(i) + 0.5) / float(STEPS)) * u;
    float w = smoothstep(liftEdge, 1.0, sMid);
    float th = mix(thetaSpine, thetaTip, w);
    x += ds * cos(th);
    z += ds * sin(th);
  }
  float restGutter = -0.007 * exp(-u * 12.0) * (1.0 - sin(uTurn * PI));
  z = max(z, 0.0045) + restGutter;

  float y = (v - 0.5) * uPageH;
  return vec3(x, y, z);
}

vec3 evalStaticPage(float u, float v) {
  // u = 0 at spine, u = 1 at outer fore-edge
  float x = uSide * u * uPageW;
  float y = (v - 0.5) * uPageH;
  // Gentle book-gutter crease near center spine (strictly <= 0 so turning leaf never clips)
  float dip = -0.012 * exp(-u * 12.0);
  return vec3(x, y, dip);
}

void main() {
  vUv = aUv;
  vec3 pos;
  vec3 norm;

  if (uIsTurning > 0.5) {
    pos = evalTurningPage(aUv.x, aUv.y);
    float eps = 0.015;
    vec3 pu = evalTurningPage(min(1.0, aUv.x + eps), aUv.y) - evalTurningPage(max(0.0, aUv.x - eps), aUv.y);
    vec3 pv = evalTurningPage(aUv.x, min(1.0, aUv.y + eps)) - evalTurningPage(aUv.x, max(0.0, aUv.y - eps));
    norm = safeNorm3(cross(pu, pv));
  } else {
    pos = evalStaticPage(aUv.x, aUv.y);
    float eps = 0.02;
    vec3 pu = evalStaticPage(min(1.0, aUv.x + eps), aUv.y) - evalStaticPage(max(0.0, aUv.x - eps), aUv.y);
    vec3 pv = evalStaticPage(aUv.x, min(1.0, aUv.y + eps)) - evalStaticPage(aUv.x, max(0.0, aUv.y - eps));
    vec3 c = cross(pu, pv);
    norm = safeNorm3(uSide < 0.0 ? -c : c);
  }

  vWorldPos = pos;
  vNormal = norm;
  gl_Position = uProjView * vec4(pos, 1.0);
}
`;

const BOOK_PAGE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vNormal;
in vec3 vWorldPos;

uniform sampler2D uFrontTex;
uniform sampler2D uBackTex;
uniform float uIsTurning;
uniform float uSide;
uniform float uTurn;
uniform float uPageW;

out vec4 fragColor;

const float PI = 3.14159265359;

vec3 safeNorm3(vec3 v) {
  float l = length(v);
  return l > 1e-5 ? v / l : vec3(0.0, 0.0, 1.0);
}

void main() {
  vec3 N = safeNorm3(vNormal);
  vec2 texUv = vUv;

  vec3 texCol;
  if (uIsTurning > 0.5) {
    if (gl_FrontFacing) {
      texCol = texture(uFrontTex, texUv).rgb;
    } else {
      N = -N;
      texCol = texture(uBackTex, vec2(1.0 - texUv.x, texUv.y)).rgb;
    }
  } else {
    if (uSide < 0.0) {
      // Static left page: vUv.x=0 is spine (right side of left page), vUv.x=1 is outer left edge
      texCol = texture(uFrontTex, vec2(1.0 - texUv.x, texUv.y)).rgb;
    } else {
      texCol = texture(uFrontTex, texUv).rgb;
    }
  }

  // Clean north-window daylight shading (soft, luminous, never muddy)
  vec3 L = safeNorm3(vec3(-0.34, 0.42, 0.84));
  float ndotl = clamp(dot(N, L), 0.0, 1.0);
  float lightMul = mix(0.89, 1.025, ndotl);

  // Subtle specular sheen along high-curvature curl crest
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H = safeNorm3(L + V);
  float crestSheen = pow(max(dot(N, H), 1e-4), 18.0) * 0.032;

  // Soft spine gutter crease occlusion near vUv.x == 0
  float gutterAo = mix(0.90, 1.0, smoothstep(0.0, 0.10, vUv.x));

  // Soft daylight shadow cast by turning leaf onto static underlying pages
  float castShadow = 1.0;
  if (uIsTurning < 0.5) {
    float archLift = sin(uTurn * PI);
    if (archLift > 0.02) {
      // Estimate turning page overhang center & spread
      float overhangX = mix(uPageW * 0.45, -uPageW * 0.45, uTurn);
      float distOver = abs(vWorldPos.x - overhangX);
      float shadowBand = exp(-(distOver * distOver) / (0.14 + archLift * 0.22));
      castShadow = 1.0 - shadowBand * archLift * 0.11;
    }
  }

  // Subtle exposed linen sewing thread ticks along static spine (vUv.x < 0.012)
  float threadMark = 0.0;
  if (uIsTurning < 0.5 && vUv.x < 0.012) {
    float stitchBand = step(0.18, fract(vUv.y * 5.0)) * (1.0 - step(0.54, fract(vUv.y * 5.0)));
    threadMark = stitchBand * (1.0 - smoothstep(0.0, 0.012, vUv.x)) * 0.45;
  }

  vec3 finalCol = texCol * lightMul * gutterAo * castShadow + vec3(crestSheen);
  finalCol = mix(finalCol, vec3(0.68, 0.63, 0.55), threadMark);

  fragColor = vec4(clamp(finalCol, vec3(0.0), vec3(1.0)), 1.0);
}
`;

function buildPerspectiveMatrix(
  fovYRad: number,
  aspect: number,
  near: number,
  far: number
): Float32Array {
  const f = 1.0 / Math.tan(fovYRad * 0.5);
  const nf = 1.0 / (near - far);
  return new Float32Array([
    f / Math.max(aspect, 1e-4), 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function buildLookAtMatrix(
  eye: [number, number, number],
  center: [number, number, number],
  up: [number, number, number]
): Float32Array {
  let zx = eye[0] - center[0];
  let zy = eye[1] - center[1];
  let zz = eye[2] - center[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function invertMat4(m: Float32Array): Float32Array {
  const out = new Float32Array(16);
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
  const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
  const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
  const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-8) return out;
  det = 1.0 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

interface PageMeshBuffers {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ibo: WebGLBuffer;
  indexCount: number;
}

function createSubdividedGrid(
  gl: WebGL2RenderingContext,
  cols: number,
  rows: number
): PageMeshBuffers | null {
  const verts = new Float32Array((cols + 1) * (rows + 1) * 2);
  let ptr = 0;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      verts[ptr++] = u;
      verts[ptr++] = v;
    }
  }

  const indices = new Uint16Array(cols * rows * 6);
  let iPtr = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p00 = j * (cols + 1) + i;
      const p10 = p00 + 1;
      const p01 = (j + 1) * (cols + 1) + i;
      const p11 = p01 + 1;
      indices[iPtr++] = p00;
      indices[iPtr++] = p10;
      indices[iPtr++] = p11;
      indices[iPtr++] = p00;
      indices[iPtr++] = p11;
      indices[iPtr++] = p01;
    }
  }

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  if (!vao || !vbo || !ibo) return null;

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  return { vao, vbo, ibo, indexCount: indices.length };
}

function linkProgram(
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

/**
 * Generates high-resolution Swiss Architectural Monograph book pages onto an offscreen canvas.
 * Total 4 double-page spreads (pages 0..7 -> Spread 0..3).
 */
function paintMonographPage(
  canvas: HTMLCanvasElement,
  pageIdx: number,
  mode: BookPlateMode
): void {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isRiso = mode === 'riso';
  const isGrid = mode === 'grid';
  const ink = isRiso ? '#1A45B8' : '#141311';
  const accent = isRiso ? '#D9381E' : '#D9381E';
  const cobalt = '#1A45B8';
  const muted = '#6F695F';

  // Pure 150gsm Munken archival cream-white paper
  ctx.fillStyle = '#FCF9F2';
  ctx.fillRect(0, 0, W, H);

  // Outer page edge crisp margin hairline
  const isLeftPage = pageIdx % 2 === 0;
  const innerM = isLeftPage ? 38 : 54;
  const outerM = isLeftPage ? 54 : 38;
  const leftX = isLeftPage ? outerM : innerM;
  const rightX = W - (isLeftPage ? innerM : outerM);
  const contentW = rightX - leftX;

  // Running header
  ctx.fillStyle = muted;
  ctx.font = '600 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('MONOLITH ARCHITECTURAL PRESS', leftX, 54);
  ctx.textAlign = 'right';
  ctx.fillText(`FOL. 0${pageIdx + 1}`, rightX, 54);
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgba(20, 19, 17, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX, 68);
  ctx.lineTo(rightX, 68);
  ctx.stroke();

  if (pageIdx === 0) {
    // Spread 0 Left: Edition Colophon Inside Leaf
    ctx.fillStyle = accent;
    ctx.font = '700 14px monospace';
    ctx.fillText('LIMITED EDITION · 001 / 400', leftX, 130);

    ctx.fillStyle = ink;
    ctx.font = '700 30px "Songti SC", serif';
    ctx.fillText('建筑与时间', leftX, 184);
    ctx.fillText('典藏线装画册', leftX, 224);

    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftX, 256);
    ctx.lineTo(leftX + 120, 256);
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '500 15px monospace';
    const specs = [
      'FORMAT: 240 × 320 MM QUARTO',
      'PAPER: 150 GSM MUNKEN PURE',
      'BINDING: SMYTH-SEWN LINEN',
      'GRID: VILLARD DE HONNECOURT',
      'ZÜRICH · EDITION MMXXV',
    ];
    specs.forEach((line, idx) => {
      ctx.fillText(line, leftX, 310 + idx * 32);
    });

    // Minimalist geometric binding stitch illustration
    ctx.strokeStyle = cobalt;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(leftX, 520, contentW, 110);
    for (let sx = leftX + 40; sx < rightX - 20; sx += 52) {
      ctx.beginPath();
      ctx.moveTo(sx, 508);
      ctx.lineTo(sx, 642);
      ctx.stroke();
    }
  } else if (pageIdx === 1) {
    // Spread 0 Right: Cover Title Plate (MONOLITH)
    ctx.fillStyle = ink;
    ctx.font = '800 58px "Helvetica Neue", sans-serif';
    ctx.fillText('MONO', leftX, 168);
    ctx.fillText('LITH', leftX, 226);

    ctx.fillStyle = accent;
    ctx.font = '700 13px monospace';
    ctx.fillText('ARCHIVAL MONOGRAPH · VOL. I', leftX, 266);

    // Bold modernist architectural concrete massing plate
    ctx.fillStyle = isRiso ? 'rgba(26, 69, 184, 0.85)' : '#141311';
    ctx.fillRect(leftX, 304, contentW, 240);

    // Architectural daylight aperture cut into massing
    ctx.fillStyle = '#FCF9F2';
    ctx.fillRect(leftX + contentW * 0.28, 344, contentW * 0.44, 152);
    ctx.fillStyle = accent;
    ctx.fillRect(leftX + contentW * 0.46, 376, 18, 120);

    ctx.fillStyle = muted;
    ctx.font = '500 13px monospace';
    ctx.fillText('DRAG PAGE CORNER LEFTWARD TO TURN →', leftX, 628);
  } else if (pageIdx === 2) {
    // Spread 1 Left: Essay & Proportion Grid
    ctx.fillStyle = cobalt;
    ctx.font = '700 13px monospace';
    ctx.fillText('CHAPTER I // PROPORTION', leftX, 118);

    ctx.fillStyle = ink;
    ctx.font = '700 32px "Helvetica Neue", sans-serif';
    ctx.fillText('SPACE IN', leftX, 166);
    ctx.fillText('SILENCE', leftX, 204);

    // Faux editorial paragraphs (crisp Swiss layout bars + legible subtitles)
    ctx.fillStyle = ink;
    ctx.font = '600 16px "Songti SC", serif';
    ctx.fillText('版心天头地脚严格遵循黄金分割，', leftX, 262);
    ctx.fillText('使大开本建筑剖面图获得呼吸空间。', leftX, 290);

    ctx.fillStyle = 'rgba(20, 19, 17, 0.16)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(leftX, 330 + i * 20, i === 5 ? contentW * 0.62 : contentW, 8);
    }

    // Golden ratio spiral construction box
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(leftX, 476, contentW, 176);
    const splitX = leftX + contentW * 0.618;
    ctx.beginPath();
    ctx.moveTo(splitX, 476);
    ctx.lineTo(splitX, 652);
    ctx.moveTo(splitX, 584);
    ctx.lineTo(rightX, 584);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(splitX, 652, contentW * 0.618, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  } else if (pageIdx === 3) {
    // Spread 1 Right: Daylight Gallery Section Elevation
    ctx.fillStyle = accent;
    ctx.font = '700 12px monospace';
    ctx.fillText('PLATE 01 · PAVILION SECTION A–A', leftX, 116);

    // Elevation architectural drawing
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(leftX, 146, contentW, 380);

    // Sloped concrete ceiling + daylight shaft
    ctx.fillStyle = isRiso ? 'rgba(217, 56, 30, 0.18)' : 'rgba(20, 19, 17, 0.08)';
    ctx.beginPath();
    ctx.moveTo(leftX + 36, 146);
    ctx.lineTo(leftX + 180, 146);
    ctx.lineTo(rightX - 36, 526);
    ctx.lineTo(leftX + 120, 526);
    ctx.closePath();
    ctx.fill();

    // Structural columns & stepped plinth
    ctx.fillStyle = ink;
    ctx.fillRect(leftX + 46, 220, 18, 260);
    ctx.fillRect(rightX - 78, 220, 18, 260);
    ctx.fillRect(leftX + 20, 480, contentW - 40, 26);

    // Cobalt dimension callouts
    ctx.strokeStyle = cobalt;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(leftX + 12, 220);
    ctx.lineTo(rightX - 12, 220);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = cobalt;
    ctx.font = '700 12px monospace';
    ctx.fillText('CLEAR SPAN 14.80 M · ELEV +6.40', leftX, 566);
    ctx.fillStyle = muted;
    ctx.font = '500 13px "Songti SC", serif';
    ctx.fillText('自然天光沿素面混凝土壁面漫射落入展廊中庭。', leftX, 602);
  } else if (pageIdx === 4) {
    // Spread 2 Left: Folded Staircase Axonometric
    ctx.fillStyle = ink;
    ctx.font = '700 13px monospace';
    ctx.fillText('PLATE 02 · FOLDED STAIRCASE STUDY', leftX, 118);

    // Origami staircase steps
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let sx = leftX + 24;
    let sy = 500;
    ctx.moveTo(sx, sy);
    for (let k = 0; k < 7; k++) {
      ctx.lineTo(sx, sy - 42);
      ctx.lineTo(sx + 48, sy - 42);
      sx += 48;
      sy -= 42;
    }
    ctx.lineTo(sx, sy + 72);
    ctx.lineTo(leftX + 76, 500);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = isRiso ? 'rgba(26, 69, 184, 0.22)' : 'rgba(20, 19, 17, 0.06)';
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.font = '700 13px monospace';
    ctx.fillText('18° CANTILEVER TREAD · 1:25', leftX, 564);
    ctx.fillStyle = 'rgba(20, 19, 17, 0.14)';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(leftX, 594 + i * 18, contentW * (0.9 - i * 0.15), 7);
    }
  } else if (pageIdx === 5) {
    // Spread 2 Right: Typographic Spread "FORM FOLLOWS PAPER"
    ctx.fillStyle = accent;
    ctx.font = '700 12px monospace';
    ctx.fillText('CHAPTER II // BOOK ARCHITECTURE', leftX, 118);

    ctx.fillStyle = ink;
    ctx.font = '700 46px "Bodoni 72", Georgia, serif';
    ctx.fillText('FORM', leftX, 206);
    ctx.fillText('FOLLOWS', leftX, 260);
    ctx.fillText('PAPER', leftX, 314);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX, 344);
    ctx.lineTo(rightX, 344);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '600 17px "Songti SC", serif';
    ctx.fillText('纸张的克重、纤维纹路与中缝折痕，', leftX, 396);
    ctx.fillText('决定了数字排版应当保有的尺度与尊严。', leftX, 428);

    // Index rows
    const rows = [
      ['01', 'PROPORTION', '014'],
      ['02', 'DAYLIGHT', '048'],
      ['03', 'BINDING', '128'],
      ['04', 'INDEX', '318'],
    ];
    rows.forEach(([num, label, pg], idx) => {
      const y = 496 + idx * 38;
      ctx.fillStyle = accent;
      ctx.font = '700 13px monospace';
      ctx.fillText(num, leftX, y);
      ctx.fillStyle = ink;
      ctx.fillText(label, leftX + 46, y);
      ctx.textAlign = 'right';
      ctx.fillText(pg, rightX, y);
      ctx.textAlign = 'left';
      ctx.strokeStyle = 'rgba(20, 19, 17, 0.14)';
      ctx.beginPath();
      ctx.moveTo(leftX, y + 12);
      ctx.lineTo(rightX, y + 12);
      ctx.stroke();
    });
  } else if (pageIdx === 6) {
    // Spread 3 Left: Smyth-Sewn Signature Diagram
    ctx.fillStyle = cobalt;
    ctx.font = '700 13px monospace';
    ctx.fillText('BINDING SCHEMATIC · 16 SIGNATURES', leftX, 120);

    for (let i = 0; i < 8; i++) {
      const y = 176 + i * 52;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(leftX, y, contentW, 34);
      ctx.fillStyle = ink;
      ctx.font = '600 12px monospace';
      ctx.fillText(`SIG. 0${i + 1} · 20 PP`, leftX + 14, y + 21);
      ctx.fillStyle = accent;
      ctx.fillRect(rightX - 36, y + 10, 14, 14);
    }
  } else {
    // Spread 3 Right: Closing Colophon Chop
    ctx.fillStyle = ink;
    ctx.font = '700 28px "Songti SC", serif';
    ctx.fillText('版权页与印制说明', leftX, 168);

    ctx.fillStyle = muted;
    ctx.font = '500 14px monospace';
    ctx.fillText('PUBLISHED IN ZÜRICH · 2025', leftX, 206);
    ctx.fillText('DESIGNED BY ATELIER GRAVITAS', leftX, 234);

    // Vermilion seal stamp
    ctx.fillStyle = accent;
    ctx.fillRect(leftX, 300, 96, 96);
    ctx.fillStyle = '#FCF9F2';
    ctx.font = '700 26px "Songti SC", serif';
    ctx.fillText('重力', leftX + 20, 340);
    ctx.fillText('造物', leftX + 20, 376);

    ctx.fillStyle = muted;
    ctx.font = '500 13px monospace';
    ctx.fillText('END OF ARCHIVAL PREVIEW', leftX, 628);
  }

  // Swiss Modular Construction Grid Overlay when mode === 'grid'
  if (isGrid) {
    ctx.strokeStyle = 'rgba(26, 69, 184, 0.36)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    const cols = 4;
    const colW = contentW / cols;
    for (let c = 0; c <= cols; c++) {
      const gx = leftX + c * colW;
      ctx.beginPath();
      ctx.moveTo(gx, 40);
      ctx.lineTo(gx, H - 40);
      ctx.stroke();
    }
    for (let gy = 84; gy <= H - 60; gy += 64) {
      ctx.beginPath();
      ctx.moveTo(leftX, gy);
      ctx.lineTo(rightX, gy);
      ctx.stroke();
    }
    // Classical diagonal Villard page construction diagonal
    ctx.strokeStyle = 'rgba(217, 56, 30, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(W, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Footer Folio Number
  ctx.fillStyle = muted;
  ctx.font = '600 12px monospace';
  ctx.textAlign = isLeftPage ? 'left' : 'right';
  ctx.fillText(`— ${String(pageIdx + 1).padStart(2, '0')} —`, isLeftPage ? leftX : rightX, H - 34);
  ctx.textAlign = 'left';
}

export class MonolithBookCurlStage {
  private host: HTMLElement;
  private canvas: HTMLCanvasElement;
  private prevBtn: HTMLButtonElement;
  private nextBtn: HTMLButtonElement;
  private spreadReadout: HTMLElement;

  private gl: WebGL2RenderingContext | null = null;
  private bgProg: WebGLProgram | null = null;
  private pageProg: WebGLProgram | null = null;
  private bgVao: WebGLVertexArrayObject | null = null;
  private bgVbo: WebGLBuffer | null = null;
  private pageMesh: PageMeshBuffers | null = null;
  private pageTextures: WebGLTexture[] = [];
  private pageCanvases: HTMLCanvasElement[] = [];

  private bgUniforms: Record<string, WebGLUniformLocation | null> = {};
  private pageUniforms: Record<string, WebGLUniformLocation | null> = {};

  private readonly pageW = 0.68;
  private readonly pageH = 0.92;
  private readonly maxLeaves = 3; // 3 turnable leaves = 4 spreads (pages 0..7)

  private active = false;
  private visible = true;
  private mode: BookPlateMode = 'final';
  private rafId = 0;

  // Book turning state:
  // `restingSpread` in [0..3]. When dragging or turning `activeLeaf`, `turn` moves in [0..1].
  private restingSpread = 0;
  private activeLeaf = 0;
  private turn = 0;
  private targetTurn = 0;
  private curlBias = 0.65; // +1 = bottom corner leads, -1 = top corner leads
  private targetBias = 0.65;

  private isDragging = false;
  private dragStartX = 0;
  private dragStartTurn = 0;
  private dragDir: 'forward' | 'backward' | null = null;
  private dragLastX = 0;
  private dragVelX = 0;
  private isHoveringCorner = false;

  private projView: Float32Array = new Float32Array(16);
  private invProjView: Float32Array = new Float32Array(16);
  private ro: ResizeObserver;
  private fallbackSvg: string;

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.button > 0) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    // Map ny [0..1] top-down -> curlBias [-1 (top) .. +1 (bottom)]
    const bias = Math.max(-0.92, Math.min(0.92, (ny - 0.5) * 2.1));

    const canForward = this.restingSpread < this.maxLeaves;
    const canBackward = this.restingSpread > 0;

    if (nx >= 0.48 && canForward) {
      this.activeLeaf = this.restingSpread;
      this.turn = this.dragDir === null ? Math.min(0.18, this.turn) : 0.0;
      this.dragDir = 'forward';
      this.dragStartTurn = this.turn;
    } else if (nx < 0.48 && canBackward) {
      this.activeLeaf = this.restingSpread - 1;
      this.dragDir = 'backward';
      this.turn = 1.0;
      this.dragStartTurn = 1.0;
    } else {
      return;
    }

    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragLastX = e.clientX;
    this.dragVelX = 0;
    this.targetBias = bias;
    this.curlBias = bias;
    this.canvas.classList.add('is-curling');
    this.canvas.setPointerCapture(e.pointerId);
    this.syncLoop();
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    if (this.isDragging) {
      const dx = e.clientX - this.dragStartX;
      this.dragVelX = this.dragVelX * 0.6 + (e.clientX - this.dragLastX) * 0.4;
      this.dragLastX = e.clientX;

      const span = Math.max(160, rect.width * 0.54);
      const deltaT = -dx / span;
      this.turn = Math.max(0.0, Math.min(1.0, this.dragStartTurn + deltaT));
      this.targetTurn = this.turn;
      this.targetBias = Math.max(-0.92, Math.min(0.92, (ny - 0.5) * 2.1));
      this.curlBias += (this.targetBias - this.curlBias) * 0.25;
      this.renderFrame();
      return;
    }

    // Gentle hover dog-ear curl invitation near right page corner
    const nearRightCorner = nx > 0.76 && ny > 0.65 && this.restingSpread < this.maxLeaves;
    if (nearRightCorner !== this.isHoveringCorner) {
      this.isHoveringCorner = nearRightCorner;
      if (this.restingSpread < this.maxLeaves) {
        this.activeLeaf = this.restingSpread;
        this.targetBias = 0.78;
        this.targetTurn = nearRightCorner ? 0.085 : 0.0;
        this.syncLoop();
      }
    }
  };

  private readonly onPointerUp = (): void => {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.canvas.classList.remove('is-curling');

    const flickForward = this.dragVelX < -3.2;
    const flickBackward = this.dragVelX > 3.2;

    if (this.dragDir === 'forward') {
      if (this.turn > 0.34 || flickForward) {
        this.targetTurn = 1.0;
        soundEngine.playPageTurn(true);
      } else {
        this.targetTurn = 0.0;
      }
    } else if (this.dragDir === 'backward') {
      if (this.turn < 0.66 || flickBackward) {
        this.targetTurn = 0.0;
        soundEngine.playPageTurn(false);
      } else {
        this.targetTurn = 1.0;
      }
    }
    this.syncLoop();
  };

  private readonly onPointerLeave = (): void => {
    if (this.isDragging) {
      this.onPointerUp();
    } else if (this.isHoveringCorner) {
      this.isHoveringCorner = false;
      this.targetTurn = 0.0;
      this.syncLoop();
    }
  };

  constructor(host: HTMLElement, fallbackSvg = '') {
    this.host = host;
    this.fallbackSvg = fallbackSvg;
    this.host.innerHTML = `
      <div class="case-live-wrap case-book-wrap">
        <canvas class="case-live-canvas" aria-label="MONOLITH Architectural Monograph 3D Interactive Book Page Curl"></canvas>
        <div class="book-control-bar">
          <div class="book-nav-group">
            <button type="button" class="case-mini-btn" data-book-prev>◀ 上一跨页</button>
            <span class="book-spread-readout">SPREAD 01 / 04</span>
            <button type="button" class="case-mini-btn" data-book-next>下一跨页 ▶</button>
          </div>
          <span class="book-drag-hint">拖拽书页右下角可实时 3D 翻卷画册</span>
        </div>
      </div>
    `;

    this.canvas = this.host.querySelector<HTMLCanvasElement>('.case-live-canvas')!;
    this.prevBtn = this.host.querySelector<HTMLButtonElement>('[data-book-prev]')!;
    this.nextBtn = this.host.querySelector<HTMLButtonElement>('[data-book-next]')!;
    this.spreadReadout = this.host.querySelector<HTMLElement>('.book-spread-readout')!;

    for (let i = 0; i < 8; i++) {
      const c = document.createElement('canvas');
      c.width = 560;
      c.height = 758;
      this.pageCanvases.push(c);
    }

    this.prevBtn.addEventListener('click', () => this.turnByButton(-1));
    this.nextBtn.addEventListener('click', () => this.turnByButton(1));
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.host);
    this.syncButtons();
  }

  private turnByButton(dir: -1 | 1): void {
    if (this.isDragging) return;
    if (dir === 1 && this.restingSpread < this.maxLeaves) {
      this.activeLeaf = this.restingSpread;
      this.dragDir = 'forward';
      this.curlBias = 0.72;
      this.targetBias = 0.72;
      this.turn = Math.max(this.turn, 0.02);
      this.targetTurn = 1.0;
      soundEngine.playPageTurn(true);
      this.syncLoop();
    } else if (dir === -1 && this.restingSpread > 0) {
      this.activeLeaf = this.restingSpread - 1;
      this.dragDir = 'backward';
      this.curlBias = 0.55;
      this.targetBias = 0.55;
      this.turn = 0.98;
      this.targetTurn = 0.0;
      soundEngine.playPageTurn(false);
      this.syncLoop();
    }
  }

  private syncButtons(): void {
    const num = String(this.restingSpread + 1).padStart(2, '0');
    this.spreadReadout.textContent = `SPREAD ${num} / 04`;
    this.prevBtn.disabled = this.restingSpread <= 0;
    this.nextBtn.disabled = this.restingSpread >= this.maxLeaves;
  }

  private initGL(): void {
    if (this.gl) return;
    const gl = createWebGL2Context(this.canvas, { alpha: false, antialias: true, depth: true });
    if (!gl) {
      if (this.fallbackSvg) this.host.innerHTML = this.fallbackSvg;
      return;
    }

    const bgProg = linkProgram(gl, BOOK_BACKDROP_VERT, BOOK_BACKDROP_FRAG);
    const pageProg = linkProgram(gl, BOOK_PAGE_VERT, BOOK_PAGE_FRAG);
    const mesh = createSubdividedGrid(gl, 48, 30);

    const bgVao = gl.createVertexArray();
    const bgVbo = gl.createBuffer();
    if (!bgProg || !pageProg || !mesh || !bgVao || !bgVbo) {
      if (bgProg) gl.deleteProgram(bgProg);
      if (pageProg) gl.deleteProgram(pageProg);
      releaseWebGLContext(gl);
      if (this.fallbackSvg) this.host.innerHTML = this.fallbackSvg;
      return;
    }

    gl.bindVertexArray(bgVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bgVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.gl = gl;
    this.bgProg = bgProg;
    this.pageProg = pageProg;
    this.bgVao = bgVao;
    this.bgVbo = bgVbo;
    this.pageMesh = mesh;

    this.bgUniforms = {
      uResolution: gl.getUniformLocation(bgProg, 'uResolution'),
      uInvProjView: gl.getUniformLocation(bgProg, 'uInvProjView'),
      uPageW: gl.getUniformLocation(bgProg, 'uPageW'),
      uPageH: gl.getUniformLocation(bgProg, 'uPageH'),
      uProgress: gl.getUniformLocation(bgProg, 'uProgress'),
    };

    this.pageUniforms = {
      uProjView: gl.getUniformLocation(pageProg, 'uProjView'),
      uPageW: gl.getUniformLocation(pageProg, 'uPageW'),
      uPageH: gl.getUniformLocation(pageProg, 'uPageH'),
      uIsTurning: gl.getUniformLocation(pageProg, 'uIsTurning'),
      uSide: gl.getUniformLocation(pageProg, 'uSide'),
      uTurn: gl.getUniformLocation(pageProg, 'uTurn'),
      uCurlBias: gl.getUniformLocation(pageProg, 'uCurlBias'),
      uFrontTex: gl.getUniformLocation(pageProg, 'uFrontTex'),
      uBackTex: gl.getUniformLocation(pageProg, 'uBackTex'),
    };

    // Allocate & upload all 8 crisp monograph page textures
    this.pageTextures = [];
    for (let i = 0; i < 8; i++) {
      const tex = gl.createTexture();
      if (!tex) continue;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.pageTextures.push(tex);
    }

    this.refreshAllPageTextures();
    this.resize();
  }

  private refreshAllPageTextures(): void {
    if (!this.gl) return;
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    for (let i = 0; i < 8 && i < this.pageTextures.length; i++) {
      paintMonographPage(this.pageCanvases[i], i, this.mode);
      gl.bindTexture(gl.TEXTURE_2D, this.pageTextures[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.pageCanvases[i]);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  }

  private disposeGL(): void {
    if (!this.gl) return;
    const gl = this.gl;
    for (const tex of this.pageTextures) gl.deleteTexture(tex);
    this.pageTextures = [];
    if (this.bgVao) gl.deleteVertexArray(this.bgVao);
    if (this.bgVbo) gl.deleteBuffer(this.bgVbo);
    if (this.pageMesh) {
      gl.deleteBuffer(this.pageMesh.vbo);
      gl.deleteBuffer(this.pageMesh.ibo);
      gl.deleteVertexArray(this.pageMesh.vao);
    }
    if (this.bgProg) gl.deleteProgram(this.bgProg);
    if (this.pageProg) gl.deleteProgram(this.pageProg);
    releaseWebGLContext(gl);
    this.bgProg = null;
    this.pageProg = null;
    this.bgVao = null;
    this.bgVbo = null;
    this.pageMesh = null;
    this.gl = null;
  }

  private resize(): void {
    if (!this.gl) return;
    const cssW = this.canvas.clientWidth;
    const cssH = this.canvas.clientHeight;
    if (cssW < 20 || cssH < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.floor(cssW * dpr);
    const h = Math.floor(cssH * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
    const aspect = w / Math.max(h, 1);
    const proj = buildPerspectiveMatrix((30 * Math.PI) / 180, aspect, 0.3, 12.0);
    const view = buildLookAtMatrix([0, -0.14, 2.38], [0, 0, 0], [0, 1, 0]);
    this.projView = mulMat4(proj, view);
    this.invProjView = invertMat4(this.projView);
    if (this.active) this.renderFrame();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.initGL();
      this.resize();
      this.renderFrame();
      this.syncLoop();
    } else {
      this.stopLoop();
      this.disposeGL();
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.syncLoop();
  }

  public setMode(mode: BookPlateMode): void {
    this.mode = mode;
    if (this.gl) {
      this.refreshAllPageTextures();
      this.renderFrame();
    }
  }

  private syncLoop(): void {
    const needsAnim = Math.abs(this.targetTurn - this.turn) > 0.002 || Math.abs(this.targetBias - this.curlBias) > 0.01;
    if (this.active && this.visible && this.gl && needsAnim) {
      if (!this.rafId) this.rafId = requestAnimationFrame(() => this.tick());
    } else {
      this.stopLoop();
    }
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick(): void {
    if (!this.active || !this.visible || !this.gl) {
      this.rafId = 0;
      return;
    }

    if (!this.isDragging) {
      const diff = this.targetTurn - this.turn;
      this.turn += diff * 0.17;
      this.curlBias += (this.targetBias - this.curlBias) * 0.16;

      if (Math.abs(diff) < 0.003) {
        this.turn = this.targetTurn;
        if (this.dragDir === 'forward' && this.turn >= 0.999) {
          this.restingSpread = Math.min(this.maxLeaves, this.activeLeaf + 1);
          this.turn = 0;
          this.targetTurn = 0;
          this.dragDir = null;
          this.syncButtons();
        } else if (this.dragDir === 'backward' && this.turn <= 0.001) {
          this.restingSpread = Math.max(0, this.activeLeaf);
          this.turn = 0;
          this.targetTurn = 0;
          this.dragDir = null;
          this.syncButtons();
        } else if (
          (this.dragDir === 'forward' && this.turn <= 0.001) ||
          (this.dragDir === 'backward' && this.turn >= 0.999)
        ) {
          this.turn = 0;
          this.targetTurn = 0;
          this.dragDir = null;
        }
        this.renderFrame();
        this.rafId = 0;
        return;
      }
    }

    this.renderFrame();
    this.rafId = requestAnimationFrame(() => this.tick());
  }

  private renderFrame(): void {
    if (!this.gl || !this.bgProg || !this.pageProg || !this.pageMesh || !this.bgVao) return;
    if (this.pageTextures.length < 8) return;

    const gl = this.gl;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0.980, 0.973, 0.953, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Determine which spread pages sit underneath and on the active leaf:
    // If idle (`turn == 0`), activeLeaf == min(restingSpread, maxLeaves - 1).
    let leaf = this.activeLeaf;
    let drawTurn = this.turn;
    if (!this.isDragging && this.dragDir === null && Math.abs(this.turn) < 0.001) {
      if (this.restingSpread >= this.maxLeaves) {
        leaf = this.maxLeaves - 1;
        drawTurn = 1.0;
      } else {
        leaf = this.restingSpread;
        drawTurn = 0.0;
      }
    }

    const leftIdx = leaf * 2;
    const frontIdx = leaf * 2 + 1;
    const backIdx = (leaf + 1) * 2;
    const rightIdx = (leaf + 1) * 2 + 1;

    // 1. Backdrop + linen hardcover board + page stack edge
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.bgProg);
    gl.bindVertexArray(this.bgVao);
    gl.uniform2f(this.bgUniforms.uResolution, this.canvas.width, this.canvas.height);
    gl.uniformMatrix4fv(this.bgUniforms.uInvProjView, false, this.invProjView);
    gl.uniform1f(this.bgUniforms.uPageW, this.pageW);
    gl.uniform1f(this.bgUniforms.uPageH, this.pageH);
    gl.uniform1f(this.bgUniforms.uProgress, leaf + drawTurn);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 2. Book pages with hardware Z-buffering
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.pageProg);
    gl.bindVertexArray(this.pageMesh.vao);
    gl.uniformMatrix4fv(this.pageUniforms.uProjView, false, this.projView);
    gl.uniform1f(this.pageUniforms.uPageW, this.pageW);
    gl.uniform1f(this.pageUniforms.uPageH, this.pageH);
    gl.uniform1f(this.pageUniforms.uTurn, drawTurn);
    gl.uniform1f(this.pageUniforms.uCurlBias, this.curlBias);

    // Static Left Page
    gl.uniform1f(this.pageUniforms.uIsTurning, 0.0);
    gl.uniform1f(this.pageUniforms.uSide, -1.0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.pageTextures[leftIdx]);
    gl.uniform1i(this.pageUniforms.uFrontTex, 0);
    gl.drawElements(gl.TRIANGLES, this.pageMesh.indexCount, gl.UNSIGNED_SHORT, 0);

    // Static Right Page
    gl.uniform1f(this.pageUniforms.uSide, 1.0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.pageTextures[rightIdx]);
    gl.uniform1i(this.pageUniforms.uFrontTex, 0);
    gl.drawElements(gl.TRIANGLES, this.pageMesh.indexCount, gl.UNSIGNED_SHORT, 0);

    // Turning Leaf (Front = recto, Back = verso via gl_FrontFacing)
    gl.uniform1f(this.pageUniforms.uIsTurning, 1.0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.pageTextures[frontIdx]);
    gl.uniform1i(this.pageUniforms.uFrontTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.pageTextures[backIdx]);
    gl.uniform1i(this.pageUniforms.uBackTex, 1);
    gl.drawElements(gl.TRIANGLES, this.pageMesh.indexCount, gl.UNSIGNED_SHORT, 0);

    gl.bindVertexArray(null);
  }

  public destroy(): void {
    this.stopLoop();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.ro.disconnect();
    this.disposeGL();
  }
}
