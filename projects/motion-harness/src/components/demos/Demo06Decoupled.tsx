import React from 'react';
import { FileCode2, FileJson, FolderArchive, Sparkles } from 'lucide-react';
import { PixelCityCanvas } from '../PixelCityCanvas';
import { Lang } from '../../i18n';

interface DemoProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

export const Demo06Decoupled: React.FC<DemoProps> = ({ step, progress, lang, paused }) => {
  // Step 3: Reusable Template Cards
  if (step === 3) {
    const templates = [
      { title: lang === 'zh-CN' ? '赛博像素夜城' : 'Cyber Pixel District', style: 'pixel' as const, actor: 'girl' as const, badge: '14 params' },
      { title: lang === 'zh-CN' ? '全息三维穿梭' : 'Hologram 3D Flyby', style: 'hologram' as const, actor: 'cat' as const, badge: '18 params' },
      { title: lang === 'zh-CN' ? '暖色剪纸剧场' : 'Warm Papercut Stage', style: 'papercut' as const, actor: 'cat' as const, badge: '12 params' },
    ];
    return (
      <div style={{ width: '100%', maxWidth: 740, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {templates.map((tpl, i) => (
          <div
            key={tpl.title}
            className={`studio-win ${i === 1 ? 'is-glow' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
          >
            <div style={{ aspectRatio: '16/10' }}>
              <PixelCityCanvas styleMode={tpl.style} actor={tpl.actor} showHud={false} paused={paused} />
            </div>
            <div style={{ padding: '11px 12px' }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>{tpl.title}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--g-dim)' }}>
                <span>{tpl.badge}</span>
                <span style={{ color: 'var(--orange)' }}>.vmg ↗</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  const tuningJson = step === 1;
  const agentEditingCode = step === 2;
  const liveScale = tuningJson ? Math.round(110 + progress * 55) : 150;
  const liveX = tuningJson ? Math.round(360 + progress * 180) : 520;

  return (
    <div style={{ width: '100%', maxWidth: 760, display: 'grid', gridTemplateColumns: '0.92fr 1.12fr', gap: 22, alignItems: 'center' }}>
      {/* Left Stack: 3 Decoupled Artifact Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {/* Card 1: src/Hero.tsx */}
        <div
          className={`studio-win ${agentEditingCode ? 'is-glow' : ''}`}
          style={{ padding: '11px 13px', opacity: tuningJson ? 0.55 : 1 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--mono)', fontSize: 10.5, marginBottom: 7 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fff' }}>
              <FileCode2 size={13} color="#ff8a4a" />
              src/Hero.tsx
            </span>
            <span style={{ color: agentEditingCode ? 'var(--orange)' : 'var(--g-dim)', fontSize: 9.5 }}>
              {agentEditingCode
                ? lang === 'zh-CN'
                  ? '✦ Agent 重构中'
                  : '✦ Agent Editing'
                : lang === 'zh-CN'
                ? '源码 · Agent 写'
                : 'Code · Agent'}
            </span>
          </div>
          <pre style={{ margin: 0, fontFamily: 'var(--mono)', fontSize: 10.5, lineHeight: 1.55, color: '#b7bcc7' }}>
            {`export function Hero({ scale, x }) {
  return <>
    <City ${agentEditingCode ? 'bloom={1.4}' : ''} />
    <Actor scale={scale} x={x} />
  </>;
}`}
          </pre>
        </div>

        {/* Card 2: document.json */}
        <div
          className={`studio-win ${tuningJson ? 'is-glow' : ''}`}
          style={{ padding: '11px 13px', borderColor: agentEditingCode ? 'rgba(79,209,139,0.5)' : undefined }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--mono)', fontSize: 10.5, marginBottom: 7 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fff' }}>
              <FileJson size={13} color="#4fd18b" />
              document.json
            </span>
            <span style={{ color: tuningJson ? 'var(--orange)' : agentEditingCode ? '#4fd18b' : 'var(--g-dim)', fontSize: 9.5 }}>
              {agentEditingCode
                ? lang === 'zh-CN'
                  ? '✓ 零冲突保留'
                  : '✓ Preserved'
                : lang === 'zh-CN'
                ? '作品数据 · 您调'
                : 'Data · User'}
            </span>
          </div>
          <pre style={{ margin: 0, fontFamily: 'var(--mono)', fontSize: 10.5, lineHeight: 1.55, color: '#d7fbe8' }}>
            {`"02 主角": {
  "scale": ${liveScale},
  "x": ${liveX}
}`}
          </pre>
        </div>

        {/* Card 3: assets/ */}
        <div className="studio-win" style={{ padding: '9px 13px', opacity: 0.88 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--mono)', fontSize: 10.5, marginBottom: 6 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fff' }}>
              <FolderArchive size={13} color="#6cc8ff" />
              assets/
            </span>
            <span style={{ color: 'var(--g-dim)', fontSize: 9.5 }}>{lang === 'zh-CN' ? '素材原件' : 'Raw Media'}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontFamily: 'var(--mono)', fontSize: 10 }}>
            {['city.webp', 'girl.svg', 'score.wav'].map((f) => (
              <span key={f} style={{ padding: '2px 7px', borderRadius: 4, background: 'var(--g-raised)', color: 'var(--g-ink-2)' }}>
                {f}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Right Exploded 3D Layered Viewport */}
      <div style={{ position: 'relative', perspective: 1100 }}>
        <div
          className="studio-win is-glow"
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16 / 9',
            transform: 'rotateY(-11deg) rotateX(3deg)',
            overflow: 'visible',
          }}
        >
          {/* Floating Layer Badges */}
          <div style={{ position: 'absolute', top: -18, left: 10, display: 'flex', gap: 8, zIndex: 10 }}>
            <span style={{ padding: '2px 7px', borderRadius: 4, background: '#17181a', border: '1px solid var(--g-line-2)', fontFamily: 'var(--mono)', fontSize: 9.5, color: '#6cc8ff' }}>
              L01 assets/
            </span>
            <span style={{ padding: '2px 7px', borderRadius: 4, background: '#17181a', border: '1px solid var(--g-line-2)', fontFamily: 'var(--mono)', fontSize: 9.5, color: '#ff8a4a' }}>
              L02 src/
            </span>
            <span style={{ padding: '2px 7px', borderRadius: 4, background: '#17181a', border: '1px solid rgba(79,209,139,0.55)', fontFamily: 'var(--mono)', fontSize: 9.5, color: '#4fd18b' }}>
              L03 document.json
            </span>
          </div>

          <div style={{ width: '100%', height: '100%', borderRadius: 10, overflow: 'hidden', position: 'relative' }}>
            <PixelCityCanvas
              actor={agentEditingCode ? 'cat' : 'girl'}
              actorScale={liveScale / 100}
              actorX={liveX / 1000}
              animateWalk={false}
              showSelection={tuningJson}
              paused={paused}
            />

            {/* Floating Live Parameter Chip on Canvas */}
            <div
              style={{
                position: 'absolute',
                right: 16,
                bottom: 18,
                padding: '6px 10px',
                borderRadius: 6,
                background: 'rgba(20, 21, 26, 0.88)',
                border: '1px solid rgba(255,106,26,0.6)',
                fontFamily: 'var(--mono)',
                fontSize: 10.5,
                color: '#ffb187',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <span>scale {liveScale}</span>
              <span>x {liveX}</span>
            </div>

            {agentEditingCode && (
              <div
                style={{
                  position: 'absolute',
                  left: 12,
                  bottom: 14,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 9px',
                  borderRadius: 5,
                  background: 'rgba(79,209,139,0.18)',
                  border: '1px solid rgba(79,209,139,0.55)',
                  color: '#d7fbe8',
                  fontSize: 10.5,
                }}
              >
                <Sparkles size={11} />
                {lang === 'zh-CN' ? '源码已更新 · 参数无损保留' : 'Code updated · Params intact'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
