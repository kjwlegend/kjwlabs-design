import React from 'react';
import { CheckCircle2, RefreshCw, Send } from 'lucide-react';
import { PixelCityCanvas } from '../PixelCityCanvas';
import { Lang } from '../../i18n';

interface DemoProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

export const Demo07DaVinci: React.FC<DemoProps> = ({ step, progress, lang, paused }) => {
  const isSent = step >= 1 || progress > 0.55;
  const isUpdated = step === 2 && progress > 0.45;

  return (
    <div style={{ width: '100%', maxWidth: 760, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {/* DaVinci Resolve Main Window */}
      <div
        className={`studio-win ${step >= 1 ? 'is-glow' : ''}`}
        style={{
          width: '100%',
          maxWidth: 680,
          transform: step === 0 ? 'translateX(26px) rotateY(-6deg)' : 'none',
        }}
      >
        <div className="studio-titlebar" style={{ padding: '7px 13px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ display: 'inline-flex', gap: 5 }}>
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#3a3b42', display: 'block' }} />
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#3a3b42', display: 'block' }} />
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#3a3b42', display: 'block' }} />
            </span>
            <span style={{ color: '#e8e8e6', fontWeight: 500 }}>DaVinci Resolve</span>
          </div>
          <span>{lang === 'zh-CN' ? '剪辑' : 'Edit'}</span>
        </div>

        {/* Viewer + OpenFX Inspector */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', borderBottom: '1px solid var(--g-line)' }}>
          <div style={{ padding: 10, background: 'var(--g-void)' }}>
            <div style={{ aspectRatio: '16/9', borderRadius: 5, overflow: 'hidden', border: '1px solid var(--g-line-2)' }}>
              <PixelCityCanvas
                styleMode={isUpdated ? 'papercut' : 'pixel'}
                actor={isUpdated ? 'cat' : 'girl'}
                paused={paused}
              />
            </div>
          </div>

          <div style={{ padding: 12, background: 'var(--g-plane)', borderLeft: '1px solid var(--g-line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11.5, fontWeight: 600 }}>{lang === 'zh-CN' ? '检查器' : 'Inspector'}</div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 9.5, color: 'var(--g-dim)' }}>OPEN FX</div>
            <div style={{ fontSize: 11, color: '#ffb187' }}>
              ■ {lang === 'zh-CN' ? 'MotionHarness 桥接组件' : 'MotionHarness Bridge'}
            </div>

            <div
              style={{
                padding: '7px 9px',
                borderRadius: 5,
                textAlign: 'center',
                fontSize: 11,
                border: step === 1 ? '1px solid var(--orange)' : '1px solid var(--g-line-2)',
                background: step === 1 ? 'rgba(255,106,26,0.16)' : 'var(--g-raised)',
                color: step === 1 ? '#ffb187' : 'var(--g-ink)',
              }}
            >
              {lang === 'zh-CN' ? '编辑 MotionHarness 工程' : 'Edit MotionHarness Project'}
            </div>

            <div
              style={{
                padding: '7px 9px',
                borderRadius: 5,
                textAlign: 'center',
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                border: step === 2 ? '1px solid #4fd18b' : '1px solid var(--g-line)',
                background: step === 2 ? 'rgba(79,209,139,0.14)' : 'var(--g-raised)',
                color: step === 2 ? '#4fd18b' : 'var(--g-ink-2)',
              }}
            >
              {isUpdated ? <CheckCircle2 size={12} /> : <RefreshCw size={11} />}
              <span>
                {isUpdated
                  ? lang === 'zh-CN'
                    ? '素材已同步更新'
                    : 'Clip Synced'
                  : lang === 'zh-CN'
                  ? '更新此素材'
                  : 'Refresh Media'}
              </span>
            </div>
          </div>
        </div>

        {/* Resolve Timeline V2 / V1 / A1 */}
        <div style={{ padding: '12px 14px', background: '#141519', display: 'flex', flexDirection: 'column', gap: 7, fontFamily: 'var(--mono)', fontSize: 10 }}>
          {/* V2: MotionHarness Overlay Clip */}
          <div style={{ display: 'grid', gridTemplateColumns: '28px 1fr', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'var(--g-dim)' }}>V2</span>
            <div style={{ height: 24, position: 'relative' }}>
              {isSent && (
                <div
                  style={{
                    position: 'absolute',
                    left: '22%',
                    width: '36%',
                    top: 0,
                    bottom: 0,
                    borderRadius: 4,
                    background: isUpdated
                      ? 'linear-gradient(90deg, #b85d38, #e8894c)'
                      : 'linear-gradient(90deg, #2b4c8c, #4b79c9)',
                    border: step >= 1 ? '1.5px solid var(--orange)' : '1px solid rgba(255,255,255,0.2)',
                    padding: '0 8px',
                    display: 'flex',
                    alignItems: 'center',
                    color: '#fff',
                    fontSize: 10,
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    transition: 'background 0.4s',
                  }}
                >
                  Orange District · MotionHarness
                </div>
              )}
            </div>
          </div>

          {/* V1: Talking Head A-roll */}
          <div style={{ display: 'grid', gridTemplateColumns: '28px 1fr', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'var(--g-dim)' }}>V1</span>
            <div style={{ height: 24, borderRadius: 4, background: 'rgba(116, 146, 94, 0.34)', border: '1px solid rgba(154, 189, 126, 0.35)', padding: '0 10px', display: 'flex', alignItems: 'center', color: '#d7e5cb' }}>
              {lang === 'zh-CN' ? '口播 · A-roll' : 'Talking Head · A-roll'}
            </div>
          </div>

          {/* A1: Waveform */}
          <div style={{ display: 'grid', gridTemplateColumns: '28px 1fr', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'var(--g-dim)' }}>A1</span>
            <div
              style={{
                height: 20,
                borderRadius: 4,
                background: 'repeating-linear-gradient(90deg, rgba(64,172,126,0.45) 0 3px, transparent 3px 6px)',
                border: '1px solid rgba(64,172,126,0.3)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Step 0: Floating Studio Export Dialog overlapping top-left */}
      {step === 0 && (
        <div
          className="studio-win is-glow"
          style={{
            position: 'absolute',
            left: 0,
            top: 8,
            width: 265,
            padding: 13,
            zIndex: 12,
          }}
        >
          <div style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 8 }}>
            {lang === 'zh-CN' ? 'MotionHarness Studio · 导出' : 'Studio · Export'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--g-dim)', marginBottom: 12 }}>
            MP4 · 1920 × 1080 · 30 fps · 8 s
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '8px 12px',
              borderRadius: 6,
              background: 'var(--orange)',
              color: '#fff',
              fontSize: 12,
              fontWeight: 500,
              boxShadow: '0 6px 20px rgba(255,106,26,0.38)',
            }}
          >
            <Send size={13} />
            <span>{lang === 'zh-CN' ? '发送到达芬奇' : 'Send to DaVinci'}</span>
          </div>
        </div>
      )}
    </div>
  );
};
