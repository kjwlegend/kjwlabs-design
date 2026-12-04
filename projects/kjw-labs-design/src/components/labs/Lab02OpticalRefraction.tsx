import React, { useEffect, useRef, useState } from 'react';
import { Aperture, RotateCcw } from 'lucide-react';
import { Lang } from '../../i18n';

interface LabProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

const OPTIC_PRESETS = [
  { ior: 1.46, angle: 24 },
  { ior: 1.68, angle: 52 },
  { ior: 1.94, angle: 78 },
];

const BANDS = [
  { name: 'R', shift: -0.04, col: 'rgba(138, 174, 255, 0.85)' },
  { name: 'G', shift: -0.015, col: 'rgba(92, 133, 255, 0.9)' },
  { name: 'B', shift: 0.01, col: 'rgba(36, 87, 255, 0.95)' },
  { name: 'UV', shift: 0.045, col: 'rgba(205, 224, 255, 0.92)' },
];

type Vec2 = [number, number];

function refractVec(dir: Vec2, nrm: Vec2, eta: number): Vec2 {
  const cosI = -(dir[0] * nrm[0] + dir[1] * nrm[1]);
  const sinT2 = eta * eta * (1 - cosI * cosI);
  if (sinT2 >= 1) {
    // Total internal reflection
    return [dir[0] + 2 * cosI * nrm[0], dir[1] + 2 * cosI * nrm[1]];
  }
  const cosT = Math.sqrt(1 - sinT2);
  return [eta * dir[0] + (eta * cosI - cosT) * nrm[0], eta * dir[1] + (eta * cosI - cosT) * nrm[1]];
}

function intersectPolygon(ro: Vec2, rd: Vec2, poly: Vec2[], ignoreEdge = -1) {
  let bestT = Infinity;
  let hitPt: Vec2 | null = null;
  let hitNrm: Vec2 = [0, 0];
  let hitEdge = -1;

  for (let i = 0; i < poly.length; i++) {
    if (i === ignoreEdge) continue;
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sx = b[0] - a[0];
    const sy = b[1] - a[1];
    const denom = rd[0] * sy - rd[1] * sx;
    if (Math.abs(denom) < 1e-6) continue;
    const qpx = a[0] - ro[0];
    const qpy = a[1] - ro[1];
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * rd[1] - qpy * rd[0]) / denom;
    if (t > 1e-4 && u >= 0 && u <= 1 && t < bestT) {
      bestT = t;
      hitPt = [ro[0] + rd[0] * t, ro[1] + rd[1] * t];
      const len = Math.hypot(sx, sy) || 1;
      // Outward normal for CCW polygon
      let nx = sy / len;
      let ny = -sx / len;
      if (nx * rd[0] + ny * rd[1] > 0) {
        nx = -nx;
        ny = -ny;
      }
      hitNrm = [nx, ny];
      hitEdge = i;
    }
  }
  return hitPt ? { t: bestT, pt: hitPt, nrm: hitNrm, edge: hitEdge } : null;
}

export const Lab02OpticalRefraction: React.FC<LabProps> = ({ step, lang, paused }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ior, setIor] = useState(OPTIC_PRESETS[0].ior);
  const [angle, setAngle] = useState(OPTIC_PRESETS[0].angle);
  const [autoSpin, setAutoSpin] = useState(true);
  const dragRef = useRef(false);
  const stateRef = useRef({ ior, angle, autoSpin, paused });
  stateRef.current = { ior, angle, autoSpin, paused };

  useEffect(() => {
    const p = OPTIC_PRESETS[step % OPTIC_PRESETS.length];
    setIor(p.ior);
    setAngle(p.angle);
  }, [step]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let spinDeg = 0;
    let prevMs = performance.now();

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (now - prevMs) / 1000);
      prevMs = now;
      const st = stateRef.current;
      if (!st.paused && st.autoSpin && !dragRef.current) {
        spinDeg = (spinDeg + dt * 11) % 360;
      }
      const totalDeg = (st.angle + (st.autoSpin ? spinDeg : 0)) % 360;
      const rad = (totalDeg * Math.PI) / 180;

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

      // Subtle optical chamber grid
      ctx.strokeStyle = 'rgba(238,241,246,0.045)';
      ctx.lineWidth = 1;
      for (let x = 24; x < W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 24; y < H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      const cx = W * 0.5;
      const cy = H * 0.5;
      const R = Math.min(W, H) * 0.31;
      const poly: Vec2[] = Array.from({ length: 6 }, (_, i) => {
        const a = rad + (i * Math.PI) / 3;
        return [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
      });

      // Crystal glass prism fill
      ctx.save();
      ctx.beginPath();
      poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
      ctx.closePath();
      const grad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      grad.addColorStop(0, 'rgba(36, 87, 255, 0.16)');
      grad.addColorStop(0.5, 'rgba(238, 241, 246, 0.08)');
      grad.addColorStop(1, 'rgba(36, 87, 255, 0.1)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(156, 184, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Trace 5 incident parallel collimated beams
      ctx.globalCompositeOperation = 'lighter';
      for (let b = -2; b <= 2; b++) {
        const ro: Vec2 = [12, cy + b * 22];
        const rd: Vec2 = [1, 0];
        const hit1 = intersectPolygon(ro, rd, poly);
        if (!hit1) {
          ctx.strokeStyle = 'rgba(238,241,246,0.35)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(ro[0], ro[1]);
          ctx.lineTo(W, ro[1]);
          ctx.stroke();
          continue;
        }

        // Incident beam
        ctx.strokeStyle = 'rgba(238,241,246,0.75)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ro[0], ro[1]);
        ctx.lineTo(hit1.pt[0], hit1.pt[1]);
        ctx.stroke();

        // Cauchy dispersion spectral split inside crystal & exiting far facet
        for (const band of BANDS) {
          const n = st.ior + band.shift * (st.ior - 0.9) * 2.2;
          const insideDir = refractVec(rd, hit1.nrm, 1 / n);
          const hit2 = intersectPolygon(hit1.pt, insideDir, poly, hit1.edge);
          if (!hit2) continue;

          ctx.strokeStyle = band.col;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(hit1.pt[0], hit1.pt[1]);
          ctx.lineTo(hit2.pt[0], hit2.pt[1]);
          ctx.stroke();

          // Exit normal points inward relative to exiting ray, so flip normal
          const exitNrm: Vec2 = [-hit2.nrm[0], -hit2.nrm[1]];
          const outDir = refractVec(insideDir, exitNrm, n);

          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(hit2.pt[0], hit2.pt[1]);
          ctx.lineTo(hit2.pt[0] + outDir[0] * W, hit2.pt[1] + outDir[1] * W);
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const criticalDeg = ((Math.asin(1 / Math.max(1.01, ior)) * 180) / Math.PI).toFixed(1);

  return (
    <div className="lab-win is-lit">
      <div className="lab-titlebar">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef1f6' }}>
          <Aperture size={12} color="#5c85ff" />
          LAB 02 · OPTICAL PRISM CAVITY
        </span>
        <span>SNELL + CAUCHY DISPERSION</span>
      </div>

      <div className="lab-body">
        <div className="lab-canvas-stage">
          <div className="lab-canvas-frame">
            <canvas
              ref={canvasRef}
              onPointerDown={() => {
                dragRef.current = true;
                setAutoSpin(false);
              }}
              onPointerUp={() => {
                dragRef.current = false;
              }}
              onPointerLeave={() => {
                dragRef.current = false;
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setAngle(Math.round(frac * 180));
              }}
              style={{ cursor: 'ew-resize' }}
            />
            <span className="lab-hint-chip">
              {lang === 'zh-CN' ? '左右拖拽直接旋转六棱光学晶腔' : 'Drag horizontally to rotate crystal'}
            </span>
          </div>
        </div>

        <div className="lab-inspector">
          <div className="lab-inspector-head">
            <span>{lang === 'zh-CN' ? '折射光学参数' : 'OPTICAL PARAMS'}</span>
            <button
              type="button"
              onClick={() => {
                setIor(1.52);
                setAngle(24);
                setAutoSpin(true);
              }}
              style={{ background: 'none', border: 0, padding: 0, color: '#8a93a6', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10 }}
            >
              <RotateCcw size={10} />
              {lang === 'zh-CN' ? '重置' : 'Reset'}
            </button>
          </div>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '折射率 n' : 'Refractive Index n'}</span>
              <span className="lab-control-val">{ior.toFixed(2)}</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={118}
              max={210}
              value={Math.round(ior * 100)}
              onChange={(e) => setIor(Number(e.target.value) / 100)}
            />
          </label>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '晶腔旋转角' : 'Prism Rotation'}</span>
              <span className="lab-control-val">{angle}°</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={0}
              max={180}
              value={angle}
              onChange={(e) => {
                setAutoSpin(false);
                setAngle(Number(e.target.value));
              }}
            />
          </label>

          <div className="lab-chip-group">
            <button
              type="button"
              className={`lab-chip-btn ${autoSpin ? 'is-active' : ''}`}
              onClick={() => setAutoSpin((v) => !v)}
            >
              {lang === 'zh-CN' ? (autoSpin ? '自动自转：开' : '自动自转：关') : autoSpin ? 'Auto Spin: ON' : 'Auto Spin: OFF'}
            </button>
          </div>

          <div className="lab-telemetry-box">
            <div>CRITICAL ANGLE: {criticalDeg}°</div>
            <div>BANDS: 4 CAUCHY CHANNELS</div>
            <div>IOR RANGE: 1.18 – 2.10</div>
          </div>
        </div>
      </div>
    </div>
  );
};
