import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Sliders } from 'lucide-react';
import { Lang } from '../../i18n';
import { MARK_FOCAL_DOT_SVG, MARK_PRISMS_SVG, MARK_VIEWBOX_H, MARK_VIEWBOX_W } from '../../opening/brandGeom';

interface LabProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

const BEZIER_PRESETS = [
  { p1: [0.16, 1.0] as [number, number], p2: [0.3, 1.0] as [number, number] },
  { p1: [0.65, 0.0] as [number, number], p2: [0.25, 1.0] as [number, number] },
  { p1: [0.34, 1.24] as [number, number], p2: [0.55, 1.0] as [number, number] },
];

function evalCubicBezier(t: number, p1: [number, number], p2: [number, number]): { y: number; dy: number } {
  // Solve x(u) = t via Newton-Raphson (5 steps)
  const cx = 3 * p1[0];
  const bx = 3 * (p2[0] - p1[0]) - cx;
  const ax = 1 - cx - bx;
  let u = t;
  for (let i = 0; i < 5; i++) {
    const x = ((ax * u + bx) * u + cx) * u - t;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(dx) < 1e-5) break;
    u = Math.max(0, Math.min(1, u - x / dx));
  }
  const cy = 3 * p1[1];
  const by = 3 * (p2[1] - p1[1]) - cy;
  const ay = 1 - cy - by;
  const y = ((ay * u + by) * u + cy) * u;
  const dyu = (3 * ay * u + 2 * by) * u + cy;
  const dxu = Math.max(0.02, (3 * ax * u + 2 * bx) * u + cx);
  return { y, dy: dyu / dxu };
}

export const Lab06BezierMotion: React.FC<LabProps> = ({ step, lang, paused }) => {
  const [p1, setP1] = useState<[number, number]>(BEZIER_PRESETS[0].p1);
  const [p2, setP2] = useState<[number, number]>(BEZIER_PRESETS[0].p2);
  const [playhead, setPlayhead] = useState(0);
  const [localPlay, setLocalPlay] = useState(true);
  const dragHandleRef = useRef<1 | 2 | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const pr = BEZIER_PRESETS[step % BEZIER_PRESETS.length];
    setP1(pr.p1);
    setP2(pr.p2);
  }, [step]);

  useEffect(() => {
    if (!localPlay || paused) return;
    let rafId = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      setPlayhead((t) => (t + dt * 0.42) % 1);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [localPlay, paused]);

  const toSvgX = (x: number) => 22 + x * 146;
  const toSvgY = (y: number) => 136 - y * 102;

  const updateHandleFromPtr = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragHandleRef.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 190;
    const sy = ((e.clientY - rect.top) / rect.height) * 170;
    const nx = Math.max(0.02, Math.min(0.98, (sx - 22) / 146));
    const ny = Math.max(-0.25, Math.min(1.28, (136 - sy) / 102));
    if (dragHandleRef.current === 1) setP1([Number(nx.toFixed(2)), Number(ny.toFixed(2))]);
    else setP2([Number(nx.toFixed(2)), Number(ny.toFixed(2))]);
  };

  const eased = evalCubicBezier(playhead, p1, p2);
  const bezierCss = `cubic-bezier(${p1[0].toFixed(2)}, ${p1[1].toFixed(2)}, ${p2[0].toFixed(2)}, ${p2[1].toFixed(2)})`;

  return (
    <div className="lab-win is-lit">
      <div className="lab-titlebar">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#eef1f6' }}>
          <Sliders size={12} color="#5c85ff" />
          LAB 06 · BEZIER & TIMELINE RIG
        </span>
        <span>{bezierCss}</span>
      </div>

      <div className="lab-body">
        {/* Left: Live Kinetic Preview + Interactive Draggable Cubic-Bezier Plot */}
        <div className="lab-canvas-stage" style={{ flexDirection: 'column', gap: 10 }}>
          <div style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 200px', gap: 10, alignItems: 'stretch' }}>
            {/* Kinetic KJW Mark Stage driven by sculpted Bezier */}
            <div
              style={{
                background: '#07090e',
                borderRadius: 7,
                border: '1px solid var(--g-line-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 205,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <svg
                width="175"
                height="112"
                viewBox={`0 0 ${MARK_VIEWBOX_W} ${MARK_VIEWBOX_H}`}
                fill="none"
              >
                {MARK_PRISMS_SVG.map((pr, i) => {
                  const localT = Math.max(0, Math.min(1, (playhead - i * 0.08) / 0.84));
                  const ev = evalCubicBezier(localT, p1, p2).y;
                  const dy = (1 - ev) * 34;
                  const op = Math.max(0.18, Math.min(1, ev));
                  const d = `M${pr.quad[0][0]} ${pr.quad[0][1]} L${pr.quad[1][0]} ${pr.quad[1][1]} L${pr.quad[2][0]} ${pr.quad[2][1]} L${pr.quad[3][0]} ${pr.quad[3][1]} Z`;
                  return (
                    <path
                      key={pr.id}
                      d={d}
                      fill={i === 0 ? '#eef1f6' : i === 1 ? '#96a6c8' : '#4a5878'}
                      opacity={op}
                      transform={`translate(${(-dy * 0.32).toFixed(2)}, ${dy.toFixed(2)})`}
                    />
                  );
                })}
                <circle
                  cx={MARK_FOCAL_DOT_SVG.cx}
                  cy={MARK_FOCAL_DOT_SVG.cy}
                  r={MARK_FOCAL_DOT_SVG.r * (0.45 + 0.55 * eased.y)}
                  fill="#2457ff"
                />
              </svg>
              <span className="lab-hint-chip">t = {(playhead * 100).toFixed(0)}%</span>
            </div>

            {/* Draggable SVG Cubic-Bezier Editor */}
            <svg
              ref={svgRef}
              viewBox="0 0 190 170"
              style={{
                width: '100%',
                height: '100%',
                minHeight: 205,
                background: '#0b0e15',
                borderRadius: 7,
                border: '1px solid var(--g-line-2)',
                touchAction: 'none',
                userSelect: 'none',
              }}
              onPointerMove={updateHandleFromPtr}
              onPointerUp={() => {
                dragHandleRef.current = null;
              }}
              onPointerLeave={() => {
                dragHandleRef.current = null;
              }}
            >
              {/* Coordinate unit grid */}
              <rect x={22} y={34} width={146} height={102} fill="none" stroke="rgba(238,241,246,0.08)" />
              <line x1={22} y1={136} x2={168} y2={34} stroke="rgba(238,241,246,0.12)" strokeDasharray="3 3" />

              {/* Control lines */}
              <line x1={22} y1={136} x2={toSvgX(p1[0])} y2={toSvgY(p1[1])} stroke="rgba(92,133,255,0.65)" strokeDasharray="2 2" />
              <line x1={168} y1={34} x2={toSvgX(p2[0])} y2={toSvgY(p2[1])} stroke="rgba(92,133,255,0.65)" strokeDasharray="2 2" />

              {/* Cubic-Bezier Curve */}
              <path
                d={`M 22 136 C ${toSvgX(p1[0])} ${toSvgY(p1[1])}, ${toSvgX(p2[0])} ${toSvgY(p2[1])}, 168 34`}
                fill="none"
                stroke="#2457ff"
                strokeWidth={2.5}
              />

              {/* Live playhead dot on curve */}
              <circle cx={toSvgX(playhead)} cy={toSvgY(eased.y)} r={3.5} fill="#eef1f6" />

              {/* Draggable P1 & P2 handles */}
              <circle
                cx={toSvgX(p1[0])}
                cy={toSvgY(p1[1])}
                r={6.5}
                fill="#07090e"
                stroke="#5c85ff"
                strokeWidth={2}
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragHandleRef.current = 1;
                }}
              />
              <circle
                cx={toSvgX(p2[0])}
                cy={toSvgY(p2[1])}
                r={6.5}
                fill="#07090e"
                stroke="#5c85ff"
                strokeWidth={2}
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragHandleRef.current = 2;
                }}
              />
              <text x={22} y={156} fill="#8a93a6" fontSize="9" fontFamily="monospace">
                {lang === 'zh-CN' ? '拖拽蓝环控制柄雕塑曲线' : 'Drag P1 / P2 curve handles'}
              </text>
            </svg>
          </div>

          {/* Synchronized Timeline Scrubber */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '6px 10px',
              background: '#0b0e15',
              borderRadius: 6,
              border: '1px solid var(--g-line)',
            }}
          >
            <button
              type="button"
              onClick={() => setLocalPlay((v) => !v)}
              style={{
                background: 'rgba(36,87,255,0.2)',
                border: '1px solid rgba(92,133,255,0.45)',
                color: '#eef1f6',
                borderRadius: 4,
                width: 24,
                height: 24,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              aria-label="Toggle playback"
            >
              {localPlay ? <Pause size={11} /> : <Play size={11} />}
            </button>
            <input
              className="lab-range"
              type="range"
              min={0}
              max={100}
              value={Math.round(playhead * 100)}
              onChange={(e) => {
                setLocalPlay(false);
                setPlayhead(Number(e.target.value) / 100);
              }}
            />
            <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: '#9cb8ff', minWidth: 44, textAlign: 'right' }}>
              {(playhead * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        <div className="lab-inspector">
          <div className="lab-inspector-head">
            <span>{lang === 'zh-CN' ? '缓动曲线参数' : 'MOTION RIG'}</span>
            <button
              type="button"
              onClick={() => {
                setP1(BEZIER_PRESETS[0].p1);
                setP2(BEZIER_PRESETS[0].p2);
                setLocalPlay(true);
              }}
              style={{ background: 'none', border: 0, padding: 0, color: '#8a93a6', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10 }}
            >
              <RotateCcw size={10} />
              {lang === 'zh-CN' ? '重置' : 'Reset'}
            </button>
          </div>

          <div className="lab-control">
            <div className="lab-control-row">
              <span>{lang === 'zh-CN' ? '预设缓动曲线' : 'Curve Presets'}</span>
            </div>
            <div className="lab-chip-group">
              {(['Expo', 'Swiss', 'Arc'] as const).map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  className="lab-chip-btn"
                  onClick={() => {
                    setP1(BEZIER_PRESETS[idx].p1);
                    setP2(BEZIER_PRESETS[idx].p2);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="lab-telemetry-box">
            <div>P1: ({p1[0].toFixed(2)}, {p1[1].toFixed(2)})</div>
            <div>P2: ({p2[0].toFixed(2)}, {p2[1].toFixed(2)})</div>
            <div>VALUE y(t): {eased.y.toFixed(3)}</div>
            <div>SLOPE dy/dt: {eased.dy.toFixed(2)}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
