import React, { useEffect, useRef, useState } from 'react';
import { Droplets, RotateCcw } from 'lucide-react';
import { Lang } from '../../i18n';

interface LabProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

const PRESETS = [
  { viscosity: 0.42, glow: 1.05, speed: 1.0 },
  { viscosity: 0.25, glow: 1.35, speed: 1.35 },
  { viscosity: 0.72, glow: 1.65, speed: 0.75 },
];

export const Lab01FluidRaymarch: React.FC<LabProps> = ({ step, lang, paused }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [viscosity, setViscosity] = useState(PRESETS[0].viscosity);
  const [glow, setGlow] = useState(PRESETS[0].glow);
  const pointerRef = useRef({ x: 0.52, y: 0.48, active: false, vx: 0, vy: 0 });
  const paramsRef = useRef({ viscosity, glow, paused, step });
  paramsRef.current = { viscosity, glow, paused, step };

  useEffect(() => {
    const p = PRESETS[step % PRESETS.length];
    setViscosity(p.viscosity);
    setGlow(p.glow);
  }, [step]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fieldW = 144;
    const fieldH = 90;
    const offCanvas = document.createElement('canvas');
    offCanvas.width = fieldW;
    offCanvas.height = fieldH;
    const offCtx = offCanvas.getContext('2d')!;
    const img = offCtx.createImageData(fieldW, fieldH);

    // Curl tracer particles
    const tracers = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 0.6180339) % 1,
      y: ((i * 0.381966) % 1),
      px: 0,
      py: 0,
      hue: i % 3 === 0 ? '#9cb8ff' : '#5c85ff',
    }));
    tracers.forEach((tr) => {
      tr.px = tr.x;
      tr.py = tr.y;
    });

    let rafId = 0;
    let simT = 0;
    let prevMs = performance.now();

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - prevMs) / 1000);
      prevMs = now;
      const { viscosity: visc, glow: gl, paused: isPaused, step: curStep } = paramsRef.current;
      const preset = PRESETS[curStep % PRESETS.length];
      if (!isPaused) simT += dt * preset.speed * (1.18 - visc * 0.55);

      const W = canvas.clientWidth || 520;
      const H = canvas.clientHeight || 325;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      const ptr = pointerRef.current;
      const b1x = ptr.active ? ptr.x : 0.5 + 0.24 * Math.cos(simT * 0.9);
      const b1y = ptr.active ? ptr.y : 0.5 + 0.2 * Math.sin(simT * 1.15);
      const b2x = 0.5 - 0.22 * Math.cos(simT * 0.72 + 1.4);
      const b2y = 0.5 + 0.22 * Math.sin(simT * 0.85 + 0.7);
      const b3x = 0.5 + 0.16 * Math.sin(simT * 1.3);
      const b3y = 0.5 - 0.17 * Math.cos(simT * 0.95);

      // Scalar SDF metaball potential raymarch evaluation on low-res grid
      const data = img.data;
      const isoSharp = 1.15 + (1 - visc) * 0.7;
      for (let py = 0; py < fieldH; py++) {
        const ny = py / fieldH;
        for (let px = 0; px < fieldW; px++) {
          const nx = px / fieldW;
          const d1 = (nx - b1x) ** 2 * 2.5 + (ny - b1y) ** 2 + 0.008;
          const d2 = (nx - b2x) ** 2 * 2.5 + (ny - b2y) ** 2 + 0.01;
          const d3 = (nx - b3x) ** 2 * 2.5 + (ny - b3y) ** 2 + 0.012;
          const pot = (0.042 / d1 + 0.036 / d2 + 0.028 / d3) * gl;
          const rim = Math.exp(-Math.pow((pot - isoSharp) * 2.4, 2));
          const core = Math.max(0, Math.min(1, (pot - 0.45) * 0.95));

          const idx = (py * fieldW + px) * 4;
          data[idx] = Math.min(255, Math.round(7 + core * 28 + rim * 165));
          data[idx + 1] = Math.min(255, Math.round(9 + core * 78 + rim * 198));
          data[idx + 2] = Math.min(255, Math.round(14 + core * 245 + rim * 255));
          data[idx + 3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(offCanvas, 0, 0, W, H);

      // Curl-field streamlines
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 1.4;
      for (const tr of tracers) {
        tr.px = tr.x;
        tr.py = tr.y;
        const dx1 = b1x - tr.x;
        const dy1 = b1y - tr.y;
        const r1 = Math.hypot(dx1, dy1) + 0.05;
        const dx2 = b2x - tr.x;
        const dy2 = b2y - tr.y;
        const r2 = Math.hypot(dx2, dy2) + 0.05;
        const vx = (-dy1 / (r1 * r1) + dx1 * 0.35) * 0.012 + (dy2 / (r2 * r2)) * 0.008;
        const vy = (dx1 / (r1 * r1) + dy1 * 0.35) * 0.012 - (dx2 / (r2 * r2)) * 0.008;

        if (!isPaused) {
          tr.x += vx * (1.2 - visc * 0.65);
          tr.y += vy * (1.2 - visc * 0.65);
        }
        if (tr.x < 0 || tr.x > 1 || tr.y < 0 || tr.y > 1 || Math.hypot(tr.x - tr.px, tr.y - tr.py) > 0.12) {
          tr.x = Math.random();
          tr.y = Math.random();
          tr.px = tr.x;
          tr.py = tr.y;
        }

        ctx.strokeStyle = tr.hue;
        ctx.globalAlpha = Math.min(0.85, 0.35 * gl);
        ctx.beginPath();
        ctx.moveTo(tr.px * W, tr.py * H);
        ctx.lineTo(tr.x * W, tr.y * H);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // Interactive singularity crosshair reticle
      const rx = b1x * W;
      const ry = b1y * H;
      ctx.strokeStyle = 'rgba(238,241,246,0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rx, ry, 11, 0, Math.PI * 2);
      ctx.moveTo(rx - 16, ry);
      ctx.lineTo(rx - 7, ry);
      ctx.moveTo(rx + 7, ry);
      ctx.lineTo(rx + 16, ry);
      ctx.moveTo(rx, ry - 16);
      ctx.lineTo(rx, ry - 7);
      ctx.moveTo(rx, ry + 7);
      ctx.lineTo(rx, ry + 16);
      ctx.stroke();
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const updatePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current.x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    pointerRef.current.y = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    pointerRef.current.active = true;
  };

  return (
    <div className="lab-win is-lit">
      <div className="lab-titlebar">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef1f6' }}>
          <Droplets size={12} color="#5c85ff" />
          LAB 01 · SDF METABALL FLUID
        </span>
        <span>60 FPS · RAYMARCH FIELD</span>
      </div>

      <div className="lab-body">
        <div className="lab-canvas-stage">
          <div className="lab-canvas-frame">
            <canvas
              ref={canvasRef}
              onPointerMove={updatePointer}
              onPointerDown={updatePointer}
              onPointerLeave={() => {
                pointerRef.current.active = false;
              }}
              style={{ cursor: 'crosshair' }}
            />
            <span className="lab-hint-chip">
              {lang === 'zh-CN' ? '移动或拖拽鼠标牵引奇点' : 'Move or drag to steer singularity'}
            </span>
          </div>
        </div>

        <div className="lab-inspector">
          <div className="lab-inspector-head">
            <span>{lang === 'zh-CN' ? '流体场参数' : 'FIELD CONTROLS'}</span>
            <button
              type="button"
              onClick={() => {
                setViscosity(PRESETS[0].viscosity);
                setGlow(PRESETS[0].glow);
              }}
              style={{ background: 'none', border: 0, padding: 0, color: '#8a93a6', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10 }}
              title="Reset"
            >
              <RotateCcw size={10} />
              {lang === 'zh-CN' ? '重置' : 'Reset'}
            </button>
          </div>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '流体粘滞度' : 'Viscosity'}</span>
              <span className="lab-control-val">{viscosity.toFixed(2)}</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={10}
              max={95}
              value={Math.round(viscosity * 100)}
              onChange={(e) => setViscosity(Number(e.target.value) / 100)}
            />
          </label>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '电蓝发光度' : 'Luminance'}</span>
              <span className="lab-control-val">{glow.toFixed(2)}×</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={50}
              max={190}
              value={Math.round(glow * 100)}
              onChange={(e) => setGlow(Number(e.target.value) / 100)}
            />
          </label>

          <div className="lab-telemetry-box">
            <div>KERNEL: SDF + CURL_VORTEX</div>
            <div>ACCENT: #2457FF KLEIN</div>
            <div>STEP: 0{step + 1} / 03</div>
          </div>
        </div>
      </div>
    </div>
  );
};
