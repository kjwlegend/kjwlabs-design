/**
 * Shared WebGL2 utilities for Atelier Gravitas V4.
 * Enforces deterministic resource cleanup (including WEBGL_lose_context)
 * so total simultaneous WebGL2 contexts across the page stays <= 3.
 */

export interface FullscreenProgram {
  program: WebGLProgram;
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
}

export const FULLSCREEN_QUAD_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPos;
out vec2 vUv;

void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export function createWebGL2Context(
  canvas: HTMLCanvasElement,
  options: WebGLContextAttributes = {}
): WebGL2RenderingContext | null {
  try {
    return canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
      ...options,
    });
  } catch {
    return null;
  }
}

export function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'unknown shader error';
    console.warn('[AtelierGravitas GL] Shader compile error:', info);
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function createFullscreenProgram(
  gl: WebGL2RenderingContext,
  fragmentSource: string,
  vertexSource: string = FULLSCREEN_QUAD_VERT
): FullscreenProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'unknown link error';
    console.warn('[AtelierGravitas GL] Program link error:', info);
    gl.deleteProgram(program);
    return null;
  }

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  if (!vao || !vbo) {
    if (vao) gl.deleteVertexArray(vao);
    if (vbo) gl.deleteBuffer(vbo);
    gl.deleteProgram(program);
    return null;
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  return { program, vao, vbo };
}

export function destroyFullscreenProgram(
  gl: WebGL2RenderingContext,
  bundle: FullscreenProgram | null
): void {
  if (!bundle) return;
  gl.deleteBuffer(bundle.vbo);
  gl.deleteVertexArray(bundle.vao);
  gl.deleteProgram(bundle.program);
}

export function releaseWebGLContext(gl: WebGL2RenderingContext | null): void {
  if (!gl) return;
  try {
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) {
      loseExt.loseContext();
    }
  } catch {
    // Ignore context loss errors during teardown
  }
}
