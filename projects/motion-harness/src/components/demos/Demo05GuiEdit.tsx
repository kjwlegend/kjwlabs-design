import React, { useEffect, useState } from 'react';
import { Crosshair, Eye, Layers, Sliders } from 'lucide-react';
import { PixelCityCanvas } from '../PixelCityCanvas';
import { Lang } from '../../i18n';

interface DemoProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

export const Demo05GuiEdit: React.FC<DemoProps> = ({ step, progress, lang, paused }) => {
  const [userScale, setUserScale] = useState<number | null>(null);
  const [userX, setUserX] = useState<number | null>(null);
  const [selectedLayer, setSelectedLayer] = useState(1);

  useEffect(() => {
    setUserScale(null);
    setUserX(null);
  }, [step]);

  const autoScale = step === 2 ? 1.0 + Math.sin(progress * Math.PI) * 0.55 : step >= 3 ? 1.32 : 1.05;
  const autoX = step === 2 ? 0.42 + progress * 0.2 : step === 3 ? 0.34 + progress * 0.32 : 0.5;
  const scale = userScale ?? autoScale;
  const posX = userX ?? autoX;

  const splitPrompt =
    lang === 'zh-CN'
      ? '把主角的位置和大小拆成可调参数，做成可编辑工程。'
      : 'Expose actor position and scale as editable Studio parameters.';

  // Step 0: Viewer + bottom Agent prompt pill
  if (step === 0) {
    const typed = splitPrompt.slice(0, Math.max(1, Math.floor(progress * splitPrompt.length * 1.15)));
    return (
      <div style={{ width: '100%', maxWidth: 620, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
        <div className="studio-win is-glow" style={{ width: '100%' }}>
          <div className="studio-titlebar" style={{ padding: '6px 12px', fontSize: 10 }}>
            <span>VIEWER · 1920 × 1080</span>
            <span>30 FPS</span>
          </div>
          <div style={{ aspectRatio: '16/9' }}>
            <PixelCityCanvas actorX={0.5} paused={paused} />
          </div>
          <div className="studio-titlebar" style={{ padding: '5px 12px', fontSize: 10, borderTop: '1px solid var(--g-line)', borderBottom: 0 }}>
            <span>FRAME 0036 / 0240</span>
            <span>STANDARD → PRO</span>
          </div>
        </div>

        <div className="studio-pill" style={{ maxWidth: '100%' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 7px', borderRadius: 5, background: 'rgba(255,106,26,0.18)', color: '#ffb187', flexShrink: 0 }}>
            <Crosshair size={12} />
            {lang === 'zh-CN' ? '点选标记' : 'Pin'}
          </span>
          <span style={{ color: 'var(--orange)', fontFamily: 'var(--mono)', fontSize: 10, flexShrink: 0 }}>● TO AGENT</span>
          <span style={{ fontSize: 12, color: '#f2f2ef', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {typed}
            <span className="stage-caret" />
          </span>
        </div>
      </div>
    );
  }

  // Steps 1–4: Full PRO Studio GUI (Layers + Monitor + Inspector + Keyframes/Bezier)
  const kfOffset = step === 3 ? 28 + progress * 34 : 44;
  const cp1x = step === 4 ? 18 + Math.sin(progress * Math.PI) * 32 : 28;
  const cp2x = step === 4 ? 82 - Math.sin(progress * Math.PI) * 28 : 74;

  const layers =
    lang === 'zh-CN'
      ? ['01 夜城 · 店铺与车流', '02 主角 · 少女', '03 霓虹 HUD 标题']
      : ['01 Night City & Cars', '02 Hero · Girl', '03 Neon HUD Title'];

  return (
    <div className="studio-win is-glow" style={{ width: '100%', maxWidth: 760, display: 'flex', flexDirection: 'column' }}>
      <div className="studio-titlebar" style={{ padding: '7px 12px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fff', fontWeight: 500 }}>
          <Sliders size={12} color="#ff6a1a" />
          MotionHarness Studio · PRO
        </span>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 10 }}>1920×1080 · 30fps</span>
      </div>

      {/* Main 3-column Studio Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr 185px', borderBottom: '1px solid var(--g-line)' }}>
        {/* Left Layers */}
        <div style={{ padding: 10, borderRight: '1px solid var(--g-line)', background: 'var(--g-plane)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'var(--mono)', fontSize: 9.5, color: 'var(--g-dim)', marginBottom: 8 }}>
            <Layers size={11} />
            <span>{lang === 'zh-CN' ? '图层管理' : 'LAYERS'}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {layers.map((name, idx) => (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedLayer(idx)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 4,
                  padding: '6px 7px',
                  borderRadius: 5,
                  border: selectedLayer === idx ? '1px solid rgba(255,106,26,0.65)' : '1px solid transparent',
                  background: selectedLayer === idx ? 'rgba(255,106,26,0.14)' : 'transparent',
                  color: selectedLayer === idx ? '#fff' : 'var(--g-ink-2)',
                  fontSize: 10.5,
                  textAlign: 'left',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                <Eye size={10} opacity={0.6} />
              </button>
            ))}
          </div>
        </div>

        {/* Center Live Viewport */}
        <div style={{ padding: 10, background: 'var(--g-void)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '100%', aspectRatio: '16/9', borderRadius: 6, overflow: 'hidden', border: '1px solid var(--g-line-2)' }}>
            <PixelCityCanvas
              actorScale={scale}
              actorX={posX}
              animateWalk={false}
              showSelection={selectedLayer === 1}
              paused={paused}
            />
          </div>
        </div>

        {/* Right Live Parameter Inspector */}
        <div style={{ padding: 10, borderLeft: '1px solid var(--g-line)', background: 'var(--g-plane)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9.5, color: step === 2 ? 'var(--orange)' : 'var(--g-dim)' }}>
            {lang === 'zh-CN' ? '参数检查器' : 'INSPECTOR'}
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 10.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--g-ink-2)' }}>{lang === 'zh-CN' ? '缩放 Scale' : 'Scale'}</span>
              <span style={{ fontFamily: 'var(--mono)', color: '#ffb187' }}>{Math.round(scale * 100)}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={175}
              value={Math.round(scale * 100)}
              onChange={(e) => setUserScale(Number(e.target.value) / 100)}
              style={{ accentColor: '#ff6a1a', width: '100%' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 10.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--g-ink-2)' }}>{lang === 'zh-CN' ? '位置 X' : 'Position X'}</span>
              <span style={{ fontFamily: 'var(--mono)', color: '#ffb187' }}>{Math.round(posX * 1920)}px</span>
            </div>
            <input
              type="range"
              min={15}
              max={85}
              value={Math.round(posX * 100)}
              onChange={(e) => setUserX(Number(e.target.value) / 100)}
              style={{ accentColor: '#ff6a1a', width: '100%' }}
            />
          </label>

          <div style={{ marginTop: 'auto', padding: '6px 8px', borderRadius: 5, background: 'rgba(255,255,255,0.03)', fontFamily: 'var(--mono)', fontSize: 9.5, color: 'var(--g-dim)' }}>
            easing: cubic-bezier(0.{(cp1x / 100).toFixed(2).slice(2)}, 0, 0.{(cp2x / 100).toFixed(2).slice(2)}, 1)
          </div>
        </div>
      </div>

      {/* Bottom Keyframe Timeline OR Cubic-Bezier Curve Editor */}
      <div style={{ padding: '10px 14px', background: 'var(--g-bg)' }}>
        {step === 4 ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 14, alignItems: 'center' }}>
            <svg viewBox="0 0 120 56" width="100%" height="68" style={{ background: 'var(--g-void)', borderRadius: 6, border: '1px solid var(--g-line)' }}>
              <line x1="12" y1="46" x2="108" y2="46" stroke="rgba(255,255,255,0.08)" />
              <line x1="12" y1="10" x2="108" y2="10" stroke="rgba(255,255,255,0.08)" />
              <line x1="12" y1="46" x2={12 + cp1x * 0.96} y2="46" stroke="rgba(255,106,26,0.55)" strokeDasharray="2 2" />
              <line x1="108" y1="10" x2={12 + cp2x * 0.96} y2="10" stroke="rgba(255,106,26,0.55)" strokeDasharray="2 2" />
              <path
                d={`M 12 46 C ${12 + cp1x * 0.96} 46, ${12 + cp2x * 0.96} 10, 108 10`}
                fill="none"
                stroke="#ff6a1a"
                strokeWidth="2.2"
              />
              <circle cx={12 + cp1x * 0.96} cy="46" r="3.5" fill="#fff" stroke="#ff6a1a" strokeWidth="1.5" />
              <circle cx={12 + cp2x * 0.96} cy="10" r="3.5" fill="#fff" stroke="#ff6a1a" strokeWidth="1.5" />
            </svg>
            <div style={{ fontSize: 11, color: 'var(--g-ink-2)', lineHeight: 1.55 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--orange)', marginBottom: 4 }}>CURVE EDITOR</div>
              {lang === 'zh-CN' ? '实时拖拽控制柄调节入场加减速' : 'Drag handles to sculpt acceleration'}
            </div>
          </div>
        ) : (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 9.5, color: 'var(--g-dim)', marginBottom: 6 }}>
              <span>KEYFRAMES · 02 ACTOR.X</span>
              <span>00:00 — 08:00</span>
            </div>
            <div style={{ position: 'relative', height: 24, borderRadius: 5, background: 'var(--g-void)', border: '1px solid var(--g-line)' }}>
              <div style={{ position: 'absolute', left: '14%', right: `${100 - kfOffset}%`, top: 11, height: 2, background: 'rgba(255,106,26,0.5)' }} />
              {/* Keyframe diamonds */}
              <span style={{ position: 'absolute', left: '14%', top: 7, width: 10, height: 10, background: '#ffb187', transform: 'translateX(-50%) rotate(45deg)' }} />
              <span
                style={{
                  position: 'absolute',
                  left: `${kfOffset}%`,
                  top: 7,
                  width: 10,
                  height: 10,
                  background: 'var(--orange)',
                  boxShadow: '0 0 10px var(--orange)',
                  transform: 'translateX(-50%) rotate(45deg)',
                  transition: 'left 0.14s linear',
                }}
              />
              <span style={{ position: 'absolute', left: '84%', top: 7, width: 10, height: 10, background: '#7f8085', transform: 'translateX(-50%) rotate(45deg)' }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
