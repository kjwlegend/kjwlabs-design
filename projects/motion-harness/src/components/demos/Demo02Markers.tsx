import React, { useEffect, useState } from 'react';
import { Check, Crosshair, Sparkles } from 'lucide-react';
import { PixelCityCanvas, SceneStyle } from '../PixelCityCanvas';
import { Lang } from '../../i18n';

interface DemoProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

export const Demo02Markers: React.FC<DemoProps> = ({ step, progress, lang, paused }) => {
  const [manualStyle, setManualStyle] = useState<SceneStyle | null>(null);

  useEffect(() => {
    setManualStyle(null);
  }, [step]);

  const noteStr =
    lang === 'zh-CN'
      ? '把这个角色换成一只橘猫，保留原来的动作。'
      : 'Replace this character with an orange tabby cat and keep the walking motion.';
  const typedNote = step === 1 ? noteStr.slice(0, Math.max(1, Math.floor(progress * noteStr.length * 1.15))) : noteStr;

  const isCat = step >= 3;
  const showMorph = step === 3 && progress < 0.72;
  const showTimeline = step >= 4;

  // Dynamic style switching in Step 5
  const autoStyle: SceneStyle =
    step < 5 ? 'pixel' : progress < 0.36 ? 'pixel' : progress < 0.7 ? 'hologram' : 'papercut';
  const activeStyle = manualStyle ?? autoStyle;

  const playheadPct = step === 4 ? 22 + progress * 55 : step === 5 ? 8 + progress * 86 : 18;

  return (
    <div style={{ width: '100%', maxWidth: 740, display: 'flex', flexDirection: 'column', gap: 12, position: 'relative' }}>
      <div style={{ display: 'grid', gridTemplateColumns: step === 2 ? '1.35fr 0.75fr' : '1fr', gap: 14, alignItems: 'center' }}>
        {/* Main Tilted Layered Monitor */}
        <div
          className="studio-win is-glow"
          style={{
            position: 'relative',
            transform: step === 0 ? 'rotateY(5deg) rotateX(2deg)' : 'none',
            overflow: 'visible',
          }}
        >
          {/* Floating Layer Tabs */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 12px', background: 'var(--g-plane)', borderBottom: '1px solid var(--g-line)', borderRadius: '10px 10px 0 0', fontFamily: 'var(--mono)', fontSize: 10 }}>
            <span style={{ color: 'var(--g-dim)' }}>
              {lang === 'zh-CN' ? 'L01 01 夜城 · 店铺与车流' : 'L01 Night City & Traffic'}
            </span>
            <span style={{ padding: '2px 8px', borderRadius: 4, background: 'rgba(255,106,26,0.16)', color: '#ffb187', border: '1px solid rgba(255,106,26,0.4)' }}>
              {isCat
                ? lang === 'zh-CN'
                  ? 'L02 主角 · 橘猫'
                  : 'L02 Actor · Orange Cat'
                : lang === 'zh-CN'
                ? 'L02 主角 · 少女'
                : 'L02 Actor · Girl'}
            </span>
            <span style={{ color: 'var(--g-dim)' }}>30 FPS</span>
          </div>

          {/* Live Pixel City Canvas */}
          <div style={{ position: 'relative', aspectRatio: '16/9', overflow: 'hidden', borderRadius: '0 0 10px 10px' }}>
            <PixelCityCanvas
              styleMode={activeStyle}
              actor={isCat ? 'cat' : 'girl'}
              actorX={0.5}
              animateWalk={step >= 3}
              showSelection={step <= 2}
              showMorphOutline={showMorph}
              paused={paused}
            />

            {/* Marker Pin on Actor */}
            {step >= 0 && step <= 3 && (
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '70%',
                  transform: 'translate(-50%, -50%)',
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: step === 3 ? '#4fd18b' : 'var(--orange)',
                  color: '#fff',
                  fontFamily: 'var(--mono)',
                  fontSize: 10,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 0 4px rgba(255,106,26,0.28)',
                }}
              >
                {step === 3 ? <Check size={12} /> : '1'}
              </div>
            )}

            {/* Step 1: Floating Annotation Popover */}
            {step === 1 && (
              <div
                className="studio-win"
                style={{
                  position: 'absolute',
                  left: '54%',
                  top: '34%',
                  width: 235,
                  padding: '10px 12px',
                  zIndex: 10,
                  borderColor: 'rgba(255,106,26,0.6)',
                }}
              >
                <div style={{ fontFamily: 'var(--mono)', fontSize: 9.5, color: 'var(--orange)', marginBottom: 5 }}>
                  #1 · {lang === 'zh-CN' ? '画面标记 · 02 主角' : 'CANVAS PIN · ACTOR'}
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.5, color: '#f2f2ef' }}>
                  {typedNote}
                  <span className="stage-caret" />
                </div>
              </div>
            )}

            {/* Frame Counter Footer */}
            <div
              style={{
                position: 'absolute',
                left: 10,
                bottom: 8,
                fontFamily: 'var(--mono)',
                fontSize: 9.5,
                color: 'rgba(255,255,255,0.65)',
                background: 'rgba(12,13,18,0.65)',
                padding: '2px 7px',
                borderRadius: 4,
              }}
            >
              FRAME {String(Math.round(playheadPct * 2.4)).padStart(4, '0')} / 0240
            </div>
          </div>
        </div>

        {/* Step 2: AI Marker Queue Side Drawer */}
        {step === 2 && (
          <div className="studio-win" style={{ padding: 13, height: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 600 }}>
              <span>{lang === 'zh-CN' ? '修改单' : 'Review Queue'}</span>
              <span style={{ color: 'var(--orange)', fontFamily: 'var(--mono)', fontSize: 10 }}>1 / 1</span>
            </div>
            <div
              style={{
                padding: 10,
                borderRadius: 7,
                background: 'rgba(255,106,26,0.1)',
                border: '1px solid rgba(255,106,26,0.42)',
                fontSize: 11.5,
                lineHeight: 1.5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--orange)', fontSize: 10.5, fontFamily: 'var(--mono)', marginBottom: 4 }}>
                <Sparkles size={11} />
                <span>{lang === 'zh-CN' ? 'Agent 处理中...' : 'Agent Running...'}</span>
              </div>
              {noteStr}
            </div>
            <div style={{ marginTop: 'auto', fontSize: 10.5, color: 'var(--g-dim)', fontFamily: 'var(--mono)' }}>
              mh markers apply --id 1
            </div>
          </div>
        )}
      </div>

      {/* Bottom Mode Pill or Timeline Marker Track */}
      {!showTimeline ? (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div className="studio-pill">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 7px', borderRadius: 5, background: 'rgba(255,106,26,0.18)', color: '#ffb187' }}>
              <Crosshair size={12} />
              {lang === 'zh-CN' ? '点选标记' : 'Pin Marker'}
              <kbd style={{ fontSize: 9.5, opacity: 0.7 }}>M</kbd>
            </span>
            <span style={{ color: 'var(--g-ink-2)', fontSize: 11.5 }}>
              {step === 3
                ? lang === 'zh-CN'
                  ? '✓ Agent 已替换为橘猫并保持行走曲线'
                  : '✓ Replaced with orange cat preserving walk cycle'
                : lang === 'zh-CN'
                ? '正在画面上写修改要求'
                : 'Annotating directly on frame'}
            </span>
          </div>
        </div>
      ) : (
        <div className="studio-win" style={{ padding: '11px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 11 }}>
            <span style={{ fontFamily: 'var(--mono)', color: 'var(--g-dim)' }}>
              TIMELINE MARKERS · 00.0s — 08.0s
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {(
                [
                  { id: 'pixel', label: lang === 'zh-CN' ? '00s 像素夜城' : '00s Pixel' },
                  { id: 'hologram', label: lang === 'zh-CN' ? '02.8s 全息三维' : '02.8s Hologram' },
                  { id: 'papercut', label: lang === 'zh-CN' ? '05.6s 剪纸画面' : '05.6s Papercut' },
                ] as { id: SceneStyle; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setManualStyle(m.id)}
                  style={{
                    padding: '3px 8px',
                    borderRadius: 4,
                    fontSize: 10.5,
                    fontFamily: 'var(--mono)',
                    border: activeStyle === m.id ? '1px solid var(--orange)' : '1px solid var(--g-line-2)',
                    background: activeStyle === m.id ? 'rgba(255,106,26,0.18)' : 'transparent',
                    color: activeStyle === m.id ? '#ffb187' : 'var(--g-dim)',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ position: 'relative', height: 22, background: 'var(--g-void)', borderRadius: 5, border: '1px solid var(--g-line)', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: '35%', top: 0, bottom: 0, width: '35%', background: 'rgba(72,212,255,0.16)', borderLeft: '2px solid #5eeeff' }} />
            <div style={{ position: 'absolute', left: '70%', top: 0, bottom: 0, width: '30%', background: 'rgba(240,198,159,0.2)', borderLeft: '2px solid #ff9d52' }} />
            <div
              style={{
                position: 'absolute',
                left: `${playheadPct}%`,
                top: 0,
                bottom: 0,
                width: 2,
                background: 'var(--orange)',
                boxShadow: '0 0 8px var(--orange)',
                transition: 'left 0.12s linear',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
