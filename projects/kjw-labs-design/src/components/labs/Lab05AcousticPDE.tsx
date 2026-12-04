import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Waves } from 'lucide-react';
import { Lang } from '../../i18n';

interface LabProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

const GRID_X = 52;
const GRID_Y = 34;

export const Lab05AcousticPDE: React.FC<LabProps> = ({ step, lang, paused }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tension, setTension] = useState(0.32);
  const [damping, setDamping] = useState(0.986);
  const pdeRef = useRef({
    uCur: new Float32Array(GRID_X * GRID_Y),
    uPrev: new Float32Array(GRID_X * GRID_Y),
    uNext: new Float32Array(GRID_X * GRID_Y),
    pulseAt: 0,
  });
  const stateRef = useRef({ tension, damping, paused, step });
  stateRef.current = { tension, damping, paused, step };

  const injectDrop = (nx: number, ny: number, strength = 1.6) => {
    const { uCur } = pdeRef.current;
    const cx = nx * (GRID_X - 1);
    const cy = ny * (GRID_Y - 1);
    for (let y = 1; y < GRID_Y - 1; y++) {
      for (let x = 1; x < GRID_X - 1; x++) {
        const d2 = (x - cx) ** 2 + (y - cy) ** 2;
        if (d2 < 14) {
          uCur[y * GRID_X + x] += strength * Math.exp(-d2 * 0.45);
        }
      }
    }
  };

  useEffect(() => {
    const pde = pdeRef.current;
    pde.uCur.fill(0);
    pde.uPrev.fill(0);
    if (step === 0) {
      injectDrop(0.34, 0.5, 2.1);
      injectDrop(0.66, 0.5, 2.1);
    } else if (step === 1) {
      injectDrop(0.5, 0.5, 2.6);
    } else {
      injectDrop(0.28, 0.38, 1.8);
      injectDrop(0.72, 0.62, -1.8);
    }
  }, [step]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let simTime = 0;
    let prevMs = performance.now();

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - prevMs) / 1000);
      prevMs = now;
      const st = stateRef.current;
      const pde = pdeRef.current;

      if (!st.paused) {
        simTime += dt;
        // Periodic gentle harmonic excitation matching current step mode
        if (simTime - pde.pulseAt > (st.step === 1 ? 0.55 : 0.95)) {
          pde.pulseAt = simTime;
          if (st.step === 0) {
            injectDrop(0.34, 0.5, 1.45);
            injectDrop(0.66, 0.5, 1.45);
          } else if (st.step === 1) {
            injectDrop(0.5, 0.5, 1.65);
          } else {
            injectDrop(0.25 + Math.random() * 0.5, 0.28 + Math.random() * 0.44, 1.45);
          }
        }

        // Fixed-step 2D Finite-Difference Wave Equation PDE:
        // uNext = 2*uCur - uPrev + c^2 * (uL + uR + uU + uD - 4*uCur)
        const c2 = st.tension;
        const damp = st.damping;
        for (let sub = 0; sub < 2; sub++) {
          const { uCur, uPrev, uNext } = pde;
          for (let y = 1; y < GRID_Y - 1; y++) {
            const row = y * GRID_X;
            for (let x = 1; x < GRID_X - 1; x++) {
              const i = row + x;
              const lap = uCur[i - 1] + uCur[i + 1] + uCur[i - GRID_X] + uCur[i + GRID_X] - 4 * uCur[i];
              let val = (2 * uCur[i] - uPrev[i] + c2 * lap) * damp;
              // Soft absorbing sponge border
              const edge = Math.min(x, GRID_X - 1 - x, y, GRID_Y - 1 - y);
              if (edge < 3) val *= 0.88;
              uNext[i] = val;
            }
          }
          pde.uPrev = uCur;
          pde.uCur = uNext;
          pde.uNext = uPrev;
        }
      }

      const W = canvas.clientWidth || 520;
      const H = canvas.clientHeight || 325;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#07090e';
      ctx.fillRect(0, 0, W, H);

      // Isometric 3D topographic contour projection of uCur heightfield
      const cx = W * 0.5;
      const cy = H * 0.52;
      const scaleX = (W * 0.72) / GRID_X;
      const scaleY = (H * 0.44) / GRID_Y;
      const tiltX = 0.22;

      const project = (gx: number, gy: number, val: number): [number, number] => {
        const nx = gx - (GRID_X - 1) * 0.5;
        const ny = gy - (GRID_Y - 1) * 0.5;
        return [
          cx + nx * scaleX - ny * scaleX * tiltX,
          cy + ny * scaleY - val * 26,
        ];
      };

      const { uCur } = pde;
      for (let y = 1; y < GRID_Y - 1; y++) {
        ctx.beginPath();
        let rowPeak = 0;
        for (let x = 1; x < GRID_X - 1; x++) {
          const v = uCur[y * GRID_X + x];
          rowPeak = Math.max(rowPeak, Math.abs(v));
          const [px, py] = project(x, y, v);
          if (x === 1) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        const heat = Math.min(1, rowPeak * 1.4);
        ctx.strokeStyle =
          heat > 0.25
            ? `rgba(${Math.round(36 + 120 * heat)}, ${Math.round(87 + 120 * heat)}, 255, ${(0.36 + 0.58 * heat).toFixed(2)})`
            : 'rgba(200, 214, 240, 0.22)';
        ctx.lineWidth = heat > 0.4 ? 1.5 : 1;
        ctx.stroke();
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const exciteAtPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));
    injectDrop(nx, ny, 2.2);
  };

  return (
    <div className="lab-win is-lit">
      <div className="lab-titlebar">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef1f6' }}>
          <Waves size={12} color="#5c85ff" />
          LAB 05 · 2D WAVE EQUATION PDE
        </span>
        <span>FINITE-DIFFERENCE · 52×34 GRID</span>
      </div>

      <div className="lab-body">
        <div className="lab-canvas-stage">
          <div className="lab-canvas-frame">
            <canvas
              ref={canvasRef}
              onPointerDown={exciteAtPointer}
              onPointerMove={(e) => {
                if (e.buttons === 1) exciteAtPointer(e);
              }}
              style={{ cursor: 'pointer' }}
            />
            <span className="lab-hint-chip">
              {lang === 'zh-CN' ? '点击或按住拖动激发干涉涟漪' : 'Click or drag to excite wave fronts'}
            </span>
          </div>
        </div>

        <div className="lab-inspector">
          <div className="lab-inspector-head">
            <span>{lang === 'zh-CN' ? '波动方程参数' : 'PDE CONTROLS'}</span>
            <button
              type="button"
              onClick={() => {
                setTension(0.32);
                setDamping(0.986);
                injectDrop(0.5, 0.5, 2.5);
              }}
              style={{ background: 'none', border: 0, padding: 0, color: '#8a93a6', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10 }}
            >
              <RotateCcw size={10} />
              {lang === 'zh-CN' ? '重置' : 'Reset'}
            </button>
          </div>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '波速平方 c²' : 'Wave Tension c²'}</span>
              <span className="lab-control-val">{tension.toFixed(2)}</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={12}
              max={46}
              value={Math.round(tension * 100)}
              onChange={(e) => setTension(Number(e.target.value) / 100)}
            />
          </label>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '能量阻尼系数' : 'Damping'}</span>
              <span className="lab-control-val">{damping.toFixed(3)}</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={940}
              max={996}
              value={Math.round(damping * 1000)}
              onChange={(e) => setDamping(Number(e.target.value) / 1000)}
            />
          </label>

          <div className="lab-chip-group">
            <button
              type="button"
              className="lab-chip-btn is-active"
              onClick={() => injectDrop(0.5, 0.5, 2.8)}
            >
              {lang === 'zh-CN' ? '注入中心脉冲' : 'Emit Center Pulse'}
            </button>
          </div>

          <div className="lab-telemetry-box">
            <div>SOLVER: ∂²u/∂t² = c²∇²u</div>
            <div>SUBSTEPS: 2 / FRAME</div>
            <div>BOUNDARY: SPONGE ABSORB</div>
          </div>
        </div>
      </div>
    </div>
  );
};
