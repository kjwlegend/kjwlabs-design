import React, { useEffect, useRef, useState } from 'react';
import { Grid, RotateCcw } from 'lucide-react';
import { Lang } from '../../i18n';

interface LabProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

const RISO_PRESETS = [
  { density: 10, offset: 2.5, showGrid: true },
  { density: 15, offset: 7.5, showGrid: false },
  { density: 7, offset: 1.0, showGrid: true },
];

export const Lab03EditorialRiso: React.FC<LabProps> = ({ step, lang }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [density, setDensity] = useState(RISO_PRESETS[0].density);
  const [offset, setOffset] = useState(RISO_PRESETS[0].offset);
  const [showGrid, setShowGrid] = useState(RISO_PRESETS[0].showGrid);

  useEffect(() => {
    const p = RISO_PRESETS[step % RISO_PRESETS.length];
    setDensity(p.density);
    setOffset(p.offset);
    setShowGrid(p.showGrid);
  }, [step]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.clientWidth || 520;
    const H = canvas.clientHeight || 325;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Warm cotton engineering press paper
    ctx.fillStyle = '#f4f4f2';
    ctx.fillRect(0, 0, W, H);

    // Subtle paper fiber noise dots
    ctx.fillStyle = 'rgba(20, 23, 31, 0.045)';
    for (let i = 0; i < 420; i++) {
      const rx = ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 173.3) * 23421.7) % 1 + 1) % 1;
      ctx.fillRect(rx * W, ry * H, 1.2, 1.2);
    }

    // Swiss 12-column grid ruler overlay
    if (showGrid) {
      const padX = 28;
      const padY = 22;
      const colW = (W - padX * 2) / 12;
      ctx.strokeStyle = 'rgba(20, 23, 31, 0.09)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= 12; c++) {
        const x = padX + c * colW;
        ctx.beginPath();
        ctx.moveTo(x, padY);
        ctx.lineTo(x, H - padY);
        ctx.stroke();
      }
      for (let r = 0; r <= 6; r++) {
        const y = padY + (r * (H - padY * 2)) / 6;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(W - padX, y);
        ctx.stroke();
      }
    }

    // Risograph Plate 1: Deep Charcoal Ink Halftone + Swiss Typography
    ctx.save();
    ctx.fillStyle = 'rgba(20, 23, 31, 0.9)';
    const pitch = Math.max(6, density);
    const cx1 = W * 0.36;
    const cy1 = H * 0.56;
    const rad1 = Math.min(W, H) * 0.28;
    for (let y = cy1 - rad1; y <= cy1 + rad1; y += pitch) {
      for (let x = cx1 - rad1; x <= cx1 + rad1; x += pitch) {
        const dist = Math.hypot(x - cx1, y - cy1) / rad1;
        if (dist <= 1) {
          const r = (1 - dist * 0.72) * (pitch * 0.38);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.font = '700 42px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillStyle = '#14171f';
    ctx.fillText('SWISS', 34, 72);
    ctx.font = '600 11px "SF Mono", Menlo, monospace';
    ctx.fillText('EDITION // 03 · 12-COL PRESS', 36, 92);
    ctx.restore();

    // Risograph Plate 2: International Klein Electric Blue (#2457ff) with user-controlled misregistration offset
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.translate(offset, -offset * 0.65);

    const cx2 = W * 0.56;
    const cy2 = H * 0.48;
    const rad2 = Math.min(W, H) * 0.25;
    ctx.fillStyle = 'rgba(36, 87, 255, 0.88)';
    for (let y = cy2 - rad2; y <= cy2 + rad2; y += pitch) {
      for (let x = cx2 - rad2; x <= cx2 + rad2; x += pitch) {
        // 18 degree slant bar mask inside halftone
        const dx = x - cx2;
        const dy = y - cy2;
        if (Math.abs(dx + dy * 0.325) < rad2 * 0.55 && Math.abs(dy) < rad2 * 0.88) {
          const r = pitch * 0.36;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.font = '700 42px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillStyle = 'rgba(36, 87, 255, 0.92)';
    ctx.fillText('PRESS', 34, 134);
    ctx.fillRect(W - 140, H - 56, 104, 16);
    ctx.restore();

    // Swiss crop & registration corner marks
    ctx.strokeStyle = 'rgba(20, 23, 31, 0.65)';
    ctx.lineWidth = 1;
    for (const [cx, cy, sx, sy] of [
      [16, 16, 1, 1],
      [W - 16, 16, -1, 1],
      [16, H - 16, 1, -1],
      [W - 16, H - 16, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * 10);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * 10, cy);
      ctx.stroke();
    }
  }, [density, offset, showGrid]);

  return (
    <div className="lab-win is-lit">
      <div className="lab-titlebar">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef1f6' }}>
          <Grid size={12} color="#5c85ff" />
          LAB 03 · RISOGRAPH & SWISS GRID
        </span>
        <span>2-PLATE MULTIPLY OVERPRINT</span>
      </div>

      <div className="lab-body">
        <div className="lab-canvas-stage">
          <div className="lab-canvas-frame">
            <canvas ref={canvasRef} />
            <span className="lab-hint-chip">
              {lang === 'zh-CN' ? '炭黑 + 克莱因电蓝双版套印模拟' : 'Charcoal + Klein Blue dual-plate press'}
            </span>
          </div>
        </div>

        <div className="lab-inspector">
          <div className="lab-inspector-head">
            <span>{lang === 'zh-CN' ? '印刷网屏参数' : 'PRESS CONTROLS'}</span>
            <button
              type="button"
              onClick={() => {
                setDensity(10);
                setOffset(2.5);
                setShowGrid(true);
              }}
              style={{ background: 'none', border: 0, padding: 0, color: '#8a93a6', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10 }}
            >
              <RotateCcw size={10} />
              {lang === 'zh-CN' ? '重置' : 'Reset'}
            </button>
          </div>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '半调网点间距' : 'Halftone Pitch'}</span>
              <span className="lab-control-val">{density} px</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={6}
              max={20}
              value={density}
              onChange={(e) => setDensity(Number(e.target.value))}
            />
          </label>

          <label className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '电蓝叠印错位' : 'Plate Offset'}</span>
              <span className="lab-control-val">{offset.toFixed(1)} px</span>
            </div>
            <input
              className="lab-range"
              type="range"
              min={0}
              max={120}
              value={Math.round(offset * 10)}
              onChange={(e) => setOffset(Number(e.target.value) / 10)}
            />
          </label>

          <div className="lab-chip-group">
            <button
              type="button"
              className={`lab-chip-btn ${showGrid ? 'is-active' : ''}`}
              onClick={() => setShowGrid((g) => !g)}
            >
              {lang === 'zh-CN' ? (showGrid ? '12 栏网格尺规：开' : '12 栏网格尺规：关') : showGrid ? '12-Col Ruler: ON' : '12-Col Ruler: OFF'}
            </button>
          </div>

          <div className="lab-telemetry-box">
            <div>INK A: CHARCOAL #14171F</div>
            <div>INK B: KLEIN #2457FF</div>
            <div>OFFSET: {offset.toFixed(1)}px</div>
          </div>
        </div>
      </div>
    </div>
  );
};
