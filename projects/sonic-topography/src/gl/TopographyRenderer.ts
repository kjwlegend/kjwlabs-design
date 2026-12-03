import { clamp } from '../math/mat4.ts';
import {
  BACKDROP_FRAG,
  BACKDROP_VERT,
  FIBER_FRAG,
  FIBER_VERT,
  PARTICLE_FRAG,
  PARTICLE_VERT,
  TERRAIN_FRAG,
  TERRAIN_VERT,
} from './ShaderSources.ts';

interface ProgramHandles {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

export interface RenderFrameState {
  timeSec: number;
  viewProj: Float32Array;
  cameraPos: readonly [number, number, number];
  epochWeights: readonly [number, number, number, number];
  audioBands: readonly [number, number, number, number];
  silkBands: readonly [number, number, number];
  chamberTint: readonly [number, number, number];
  roomTurbulence: number;
  act5Dim: number;
  contourDensity: number;
  cursorWorldX: number;
  cursorWorldZ: number;
  cursorActive: number;
  cursorCharge: number;
  simGridSize: number;
  simData: Float32Array;
}

/**
 * High-performance native WebGL2 renderer:
 * 1) Procedural atmosphere/paper/studio backdrop pass
 * 2) 224x224 (50,176 vertices) heightfield mesh with fwidth() anti-aliased contours
 * 3) 16,384-segment dynamic microfiber lattice
 * 4) 6,400-particle acoustic & magnetic flux field
 */
export class TopographyRenderer {
  public readonly canvas: HTMLCanvasElement;
  public readonly gl: WebGL2RenderingContext;

  private backdropProg: ProgramHandles;
  private terrainProg: ProgramHandles;
  private fiberProg: ProgramHandles;
  private particleProg: ProgramHandles;

  private emptyVao: WebGLVertexArrayObject;
  private terrainVao: WebGLVertexArrayObject;
  private terrainIndexCount = 0;

  private fiberVao: WebGLVertexArrayObject;
  private fiberVertexCount = 0;

  private particleVao: WebGLVertexArrayObject;
  private particleCount = 6400;

  private simTex: WebGLTexture;
  private simGridSize: number;
  private pixelRatio = 1;
  private width = 1;
  private height = 1;

  constructor(canvas: HTMLCanvasElement, simGridSize: number) {
    this.canvas = canvas;
    this.simGridSize = simGridSize;

    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is required for AURA ONE Acoustic Topography.');
    }
    this.gl = gl;

    this.backdropProg = this.createProgram(BACKDROP_VERT, BACKDROP_FRAG, [
      'uTime',
      'uResolution',
      'uEpochWeights',
      'uAudioBands',
      'uSilkBands',
      'uChamberTint',
      'uAct5Dim',
    ]);

    this.terrainProg = this.createProgram(TERRAIN_VERT, TERRAIN_FRAG, [
      'uViewProj',
      'uSimTex',
      'uSimGridSize',
      'uTime',
      'uContourDensity',
      'uCameraPos',
      'uEpochWeights',
      'uAudioBands',
      'uCursorInfo',
      'uRoomTurbulence',
      'uSilkBands',
      'uChamberTint',
      'uAct5Dim',
    ]);

    this.fiberProg = this.createProgram(FIBER_VERT, FIBER_FRAG, [
      'uViewProj',
      'uSimTex',
      'uSimGridSize',
      'uTime',
      'uEpochWeights',
      'uAudioBands',
      'uSilkBands',
      'uChamberTint',
      'uAct5Dim',
    ]);

    this.particleProg = this.createProgram(PARTICLE_VERT, PARTICLE_FRAG, [
      'uViewProj',
      'uSimTex',
      'uSimGridSize',
      'uTime',
      'uPixelRatio',
      'uEpochWeights',
      'uAudioBands',
      'uSilkBands',
      'uChamberTint',
      'uAct5Dim',
    ]);

    this.emptyVao = gl.createVertexArray()!;
    this.terrainVao = this.buildTerrainMesh(224);
    this.fiberVao = this.buildMicrofiberLattice(64, 128);
    this.particleVao = this.buildParticleSeeds(this.particleCount);
    this.simTex = this.createSimulationTexture(simGridSize);
  }

  private compileShader(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
      gl.deleteShader(shader);
      throw new Error(`Shader compilation failed:\n${log}`);
    }
    return shader;
  }

  private createProgram(
    vertSrc: string,
    fragSrc: string,
    uniformNames: string[]
  ): ProgramHandles {
    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, vertSrc);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fragSrc);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) || 'Unknown program link error';
      gl.deleteProgram(program);
      throw new Error(`Program linking failed:\n${log}`);
    }

    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    for (const name of uniformNames) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms };
  }

  private buildTerrainMesh(meshRes: number): WebGLVertexArrayObject {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);

    const vertCount = meshRes * meshRes;
    const uvs = new Float32Array(vertCount * 2);
    const inv = 1.0 / (meshRes - 1);

    let ptr = 0;
    for (let z = 0; z < meshRes; z++) {
      const v = z * inv;
      for (let x = 0; x < meshRes; x++) {
        uvs[ptr++] = x * inv;
        uvs[ptr++] = v;
      }
    }

    const quadCount = (meshRes - 1) * (meshRes - 1);
    const indices = new Uint32Array(quadCount * 6);
    let idx = 0;
    for (let z = 0; z < meshRes - 1; z++) {
      for (let x = 0; x < meshRes - 1; x++) {
        const i00 = z * meshRes + x;
        const i10 = i00 + 1;
        const i01 = i00 + meshRes;
        const i11 = i01 + 1;

        indices[idx++] = i00;
        indices[idx++] = i01;
        indices[idx++] = i10;

        indices[idx++] = i10;
        indices[idx++] = i01;
        indices[idx++] = i11;
      }
    }
    this.terrainIndexCount = indices.length;

    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const ebo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    return vao;
  }

  private buildMicrofiberLattice(lineCount: number, segmentsPerLine: number): WebGLVertexArrayObject {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);

    const totalVertices = 2 * lineCount * segmentsPerLine * 2;
    this.fiberVertexCount = totalVertices;
    const data = new Float32Array(totalVertices * 3);

    let p = 0;
    for (let l = 0; l < lineCount; l++) {
      const fixed = (l + 0.5) / lineCount;
      for (let s = 0; s < segmentsPerLine; s++) {
        const t0 = s / segmentsPerLine;
        const t1 = (s + 1) / segmentsPerLine;
        data[p++] = t0;
        data[p++] = fixed;
        data[p++] = 0.0;
        data[p++] = t1;
        data[p++] = fixed;
        data[p++] = 0.0;

        data[p++] = fixed;
        data[p++] = t0;
        data[p++] = 1.0;
        data[p++] = fixed;
        data[p++] = t1;
        data[p++] = 1.0;
      }
    }

    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);

    gl.bindVertexArray(null);
    return vao;
  }

  private buildParticleSeeds(count: number): WebGLVertexArrayObject {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);

    const seeds = new Float32Array(count * 4);
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const o = i * 4;
      seeds[o] = nextRand();
      seeds[o + 1] = nextRand();
      seeds[o + 2] = nextRand();
      seeds[o + 3] = 0.4 + nextRand() * 0.9;
    }

    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

    gl.bindVertexArray(null);
    return vao;
  }

  private createSimulationTexture(gridSize: number): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const empty = new Float32Array(gridSize * gridSize * 2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, gridSize, gridSize, 0, gl.RG, gl.FLOAT, empty);
    return tex;
  }

  public resize(cssWidth: number, cssHeight: number, maxDpr = 1.5): void {
    this.pixelRatio = clamp(window.devicePixelRatio || 1, 1, maxDpr);
    this.width = Math.max(1, Math.round(cssWidth * this.pixelRatio));
    this.height = Math.max(1, Math.round(cssHeight * this.pixelRatio));
    if (this.canvas.width !== this.width || this.canvas.height !== this.height) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    this.gl.viewport(0, 0, this.width, this.height);
  }

  public render(state: RenderFrameState): void {
    const gl = this.gl;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.simTex);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      this.simGridSize,
      this.simGridSize,
      gl.RG,
      gl.FLOAT,
      state.simData
    );

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1) Backdrop pass
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.backdropProg.program);
    gl.uniform1f(this.backdropProg.uniforms.uTime, state.timeSec);
    gl.uniform2f(this.backdropProg.uniforms.uResolution, this.width, this.height);
    gl.uniform4fv(this.backdropProg.uniforms.uEpochWeights, state.epochWeights);
    gl.uniform4fv(this.backdropProg.uniforms.uAudioBands, state.audioBands);
    gl.uniform3fv(this.backdropProg.uniforms.uSilkBands, state.silkBands);
    gl.uniform3fv(this.backdropProg.uniforms.uChamberTint, state.chamberTint);
    gl.uniform1f(this.backdropProg.uniforms.uAct5Dim, state.act5Dim);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2) Main topographic mesh
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.terrainProg.program);
    gl.uniformMatrix4fv(this.terrainProg.uniforms.uViewProj, false, state.viewProj);
    gl.uniform1i(this.terrainProg.uniforms.uSimTex, 0);
    gl.uniform1f(this.terrainProg.uniforms.uSimGridSize, state.simGridSize);
    gl.uniform1f(this.terrainProg.uniforms.uTime, state.timeSec);
    gl.uniform1f(this.terrainProg.uniforms.uContourDensity, state.contourDensity);
    gl.uniform3fv(this.terrainProg.uniforms.uCameraPos, state.cameraPos);
    gl.uniform4fv(this.terrainProg.uniforms.uEpochWeights, state.epochWeights);
    gl.uniform4fv(this.terrainProg.uniforms.uAudioBands, state.audioBands);
    gl.uniform4f(
      this.terrainProg.uniforms.uCursorInfo,
      state.cursorWorldX,
      state.cursorWorldZ,
      state.cursorActive,
      state.cursorCharge
    );
    gl.uniform1f(this.terrainProg.uniforms.uRoomTurbulence, state.roomTurbulence);
    gl.uniform3fv(this.terrainProg.uniforms.uSilkBands, state.silkBands);
    gl.uniform3fv(this.terrainProg.uniforms.uChamberTint, state.chamberTint);
    gl.uniform1f(this.terrainProg.uniforms.uAct5Dim, state.act5Dim);

    gl.bindVertexArray(this.terrainVao);
    gl.drawElements(gl.TRIANGLES, this.terrainIndexCount, gl.UNSIGNED_INT, 0);

    // 3) Dynamic microfiber lattice
    gl.depthMask(false);
    gl.useProgram(this.fiberProg.program);
    gl.uniformMatrix4fv(this.fiberProg.uniforms.uViewProj, false, state.viewProj);
    gl.uniform1i(this.fiberProg.uniforms.uSimTex, 0);
    gl.uniform1f(this.fiberProg.uniforms.uSimGridSize, state.simGridSize);
    gl.uniform1f(this.fiberProg.uniforms.uTime, state.timeSec);
    gl.uniform4fv(this.fiberProg.uniforms.uEpochWeights, state.epochWeights);
    gl.uniform4fv(this.fiberProg.uniforms.uAudioBands, state.audioBands);
    gl.uniform3fv(this.fiberProg.uniforms.uSilkBands, state.silkBands);
    gl.uniform3fv(this.fiberProg.uniforms.uChamberTint, state.chamberTint);
    gl.uniform1f(this.fiberProg.uniforms.uAct5Dim, state.act5Dim);

    gl.bindVertexArray(this.fiberVao);
    gl.drawArrays(gl.LINES, 0, this.fiberVertexCount);

    // 4) Magnetic & acoustic flux particles
    const additiveWeight = state.epochWeights[2] * 0.65 + state.epochWeights[3];
    if (additiveWeight > 0.45) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    } else {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    gl.useProgram(this.particleProg.program);
    gl.uniformMatrix4fv(this.particleProg.uniforms.uViewProj, false, state.viewProj);
    gl.uniform1i(this.particleProg.uniforms.uSimTex, 0);
    gl.uniform1f(this.particleProg.uniforms.uSimGridSize, state.simGridSize);
    gl.uniform1f(this.particleProg.uniforms.uTime, state.timeSec);
    gl.uniform1f(this.particleProg.uniforms.uPixelRatio, this.pixelRatio);
    gl.uniform4fv(this.particleProg.uniforms.uEpochWeights, state.epochWeights);
    gl.uniform4fv(this.particleProg.uniforms.uAudioBands, state.audioBands);
    gl.uniform3fv(this.particleProg.uniforms.uSilkBands, state.silkBands);
    gl.uniform3fv(this.particleProg.uniforms.uChamberTint, state.chamberTint);
    gl.uniform1f(this.particleProg.uniforms.uAct5Dim, state.act5Dim);

    gl.bindVertexArray(this.particleVao);
    gl.drawArrays(gl.POINTS, 0, this.particleCount);

    gl.depthMask(true);
    gl.bindVertexArray(null);
  }
}
