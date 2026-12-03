import React, { useEffect, useState } from 'react';
import { ArrowUp, CheckCircle2, Layers } from 'lucide-react';
import { PixelCityCanvas } from '../PixelCityCanvas';
import { Lang } from '../../i18n';

interface DemoProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

const STACKS = [
  {
    id: 'three',
    label: 'Three.js',
    importLine: "import * as THREE from 'three';",
  },
  {
    id: 'gsap',
    label: 'GSAP',
    importLine: "import gsap from 'gsap';",
  },
  {
    id: 'canvas',
    label: 'Canvas 2D',
    importLine: "const ctx = canvas.getContext('2d');",
  },
  {
    id: 'react',
    label: 'React',
    importLine: "import { createRoot } from 'react-dom/client';",
  },
];

export const Demo01Workspace: React.FC<DemoProps> = ({ step, progress, lang, paused }) => {
  const [manualStack, setManualStack] = useState<number | null>(null);

  useEffect(() => {
    setManualStack(null);
  }, [step]);

  const autoStackIdx = step === 1 ? Math.min(3, Math.floor(progress * 4)) : 3;
  const activeStackIdx = manualStack ?? autoStackIdx;
  const activeStack = STACKS[activeStackIdx];

  const promptStr =
    lang === 'zh-CN'
      ? '做一段 8 秒的像素城市开场，主角从左边走进来。'
      : 'Create an 8s pixel night city intro with our hero walking in from the left.';
  const typedPrompt = step === 0 ? promptStr.slice(0, Math.max(1, Math.floor(progress * promptStr.length * 1.15))) : promptStr;

  const mhTasks =
    lang === 'zh-CN'
      ? ['搭预览服务', '逐帧导出', '音画合成', '任意时间定位', '工程打包']
      : ['Preview Server', 'Frame Export', 'A/V Muxing', 'Seek Any Frame', 'Project Bundle'];

  // Step 0: Floating dark TO AGENT prompt bar
  if (step === 0) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        <div
          className="studio-win is-glow"
          style={{
            width: 'min(560px, 92%)',
            padding: '18px 20px 20px',
            borderRadius: 14,
            background: '#22242a',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontFamily: 'var(--mono)', fontSize: 10.5, letterSpacing: '0.16em', color: 'var(--g-dim)', marginBottom: 14 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--orange)' }} />
            <span>TO AGENT</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14, minHeight: 54 }}>
            <div style={{ fontSize: 16, lineHeight: 1.55, color: '#f2f2ef' }}>
              {typedPrompt}
              <span className="stage-caret" />
            </div>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 7,
                background: progress > 0.78 ? 'var(--orange)' : '#32343c',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'background 0.25s',
              }}
            >
              <ArrowUp size={15} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Step 3: Zero-boilerplate comparison card
  if (step === 3) {
    return (
      <div style={{ width: '100%', maxWidth: 680, display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 18, alignItems: 'stretch' }}>
        <div className="studio-win" style={{ padding: 18, opacity: 0.76 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, color: 'var(--g-dim)', letterSpacing: '0.12em', marginBottom: 12 }}>
            {lang === 'zh-CN' ? '从零搭建' : 'FROM SCRATCH'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {mhTasks.map((t) => (
              <div
                key={t}
                style={{
                  padding: '8px 10px',
                  borderRadius: 6,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px dashed rgba(255,255,255,0.1)',
                  fontSize: 12.5,
                  color: 'var(--g-faint)',
                  textDecoration: 'line-through',
                }}
              >
                {t}
              </div>
            ))}
          </div>
        </div>

        <div className="studio-win is-glow" style={{ padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 10.5, color: 'var(--orange)', letterSpacing: '0.12em' }}>
                {lang === 'zh-CN' ? 'MOTIONHARNESS 负责' : 'HANDLED BY MOTIONHARNESS'}
              </span>
              <Layers size={14} color="#ff6a1a" />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 16 }}>
              {mhTasks.map((t) => (
                <span
                  key={t}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 9px',
                    borderRadius: 5,
                    background: 'rgba(255,106,26,0.12)',
                    border: '1px solid rgba(255,106,26,0.34)',
                    fontSize: 11.5,
                    color: '#ffd2b5',
                  }}
                >
                  <CheckCircle2 size={12} color="#ff6a1a" />
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--g-line-2)', aspectRatio: '16/9' }}>
            <PixelCityCanvas paused={paused} />
          </div>
        </div>
      </div>
    );
  }

  // Step 1 & Step 2: 3D Tilted Code Editor + Fanned Stack Preview Cards
  const highlightContract = step === 2;

  return (
    <div
      style={{
        width: '100%',
        display: 'grid',
        gridTemplateColumns: '1.05fr 1fr',
        gap: 20,
        alignItems: 'center',
        perspective: 1300,
      }}
    >
      {/* Left 3D Tilted Code Editor */}
      <div
        className="studio-win"
        style={{
          transform: 'rotateY(10deg) rotateX(2deg)',
          padding: 14,
          background: '#191b20',
        }}
      >
        {/* Stack Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
          {STACKS.map((st, idx) => {
            const on = idx === activeStackIdx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setManualStack(idx)}
                style={{
                  padding: '4px 9px',
                  borderRadius: 5,
                  fontSize: 11,
                  fontFamily: 'var(--mono)',
                  border: on ? '1px solid var(--orange)' : '1px solid var(--g-line-2)',
                  background: on ? 'rgba(255,106,26,0.15)' : 'rgba(255,255,255,0.03)',
                  color: on ? '#ffb187' : 'var(--g-dim)',
                  transition: 'all 0.2s',
                }}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, color: 'var(--g-dim)', paddingBottom: 8, borderBottom: '1px solid var(--g-line)', marginBottom: 10 }}>
          src/scene.js <span style={{ marginLeft: 8, opacity: 0.55 }}>STANDARD</span>
        </div>

        <pre
          style={{
            margin: 0,
            fontFamily: 'var(--mono)',
            fontSize: 11.5,
            lineHeight: 1.72,
            color: '#c8cdd6',
            overflowX: 'auto',
          }}
        >
          <code>
            <div style={{ opacity: highlightContract ? 0.42 : 1 }}>
              <span style={{ color: '#6b7280', marginRight: 10 }}>1</span>
              <span style={{ color: '#ff8a4a' }}>{activeStack.importLine}</span>
            </div>
            <div style={{ opacity: highlightContract ? 0.42 : 1 }}>
              <span style={{ color: '#6b7280', marginRight: 10 }}>2</span>
              import &apos;./style.css&apos;;
            </div>
            <div>
              <span style={{ color: '#6b7280', marginRight: 10 }}>3</span>
            </div>
            <div
              style={{
                background: highlightContract ? 'rgba(255, 106, 26, 0.14)' : 'transparent',
                borderLeft: highlightContract ? '2px solid var(--orange)' : '2px solid transparent',
                paddingLeft: 6,
                marginLeft: -8,
                transition: 'all 0.35s',
              }}
            >
              <div>
                <span style={{ color: '#6b7280', marginRight: 10 }}>4</span>
                export default function (&#123; root, width, height &#125;) &#123;
              </div>
              <div>
                <span style={{ color: '#6b7280', marginRight: 10 }}>5</span>
                {'  '}const scene = build(root, width, height);
              </div>
              <div>
                <span style={{ color: '#6b7280', marginRight: 10 }}>6</span>
                {'  '}return &#123;
              </div>
              <div style={{ color: highlightContract ? '#ffd4b5' : '#c8cdd6' }}>
                <span style={{ color: '#6b7280', marginRight: 10 }}>7</span>
                {'    '}prepareFrame(time) &#123; scene.seek(time); &#125;,
              </div>
              <div style={{ color: highlightContract ? '#ffd4b5' : '#c8cdd6' }}>
                <span style={{ color: '#6b7280', marginRight: 10 }}>8</span>
                {'    '}dispose() &#123; scene.destroy(); &#125;,
              </div>
              <div>
                <span style={{ color: '#6b7280', marginRight: 10 }}>9</span>
                {'  '}&#125;;
              </div>
              <div>
                <span style={{ color: '#6b7280', marginRight: 10 }}>10</span>
                &#125;
              </div>
            </div>
          </code>
        </pre>
      </div>

      {/* Right Stacked 3D Preview Monitors */}
      <div style={{ position: 'relative', height: 250, transform: 'rotateY(-9deg) rotateX(2deg)' }}>
        {[2, 1, 0].map((depth) => {
          const stackItem = STACKS[(activeStackIdx - depth + STACKS.length) % STACKS.length];
          const isFront = depth === 0;
          return (
            <div
              key={stackItem.id}
              className={`studio-win ${isFront ? 'is-glow' : ''}`}
              style={{
                position: 'absolute',
                inset: 0,
                transform: `translate3d(${-depth * 10}px, ${-depth * 14}px, ${-depth * 24}px)`,
                opacity: isFront ? 1 : 0.48 - depth * 0.14,
                zIndex: 4 - depth,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div className="studio-titlebar" style={{ padding: '6px 11px', fontSize: 10 }}>
                <span>
                  <strong style={{ color: 'var(--orange)', marginRight: 6 }}>{stackItem.label}</strong>
                  src/scene.js
                </span>
                <span>30 FPS</span>
              </div>
              <div style={{ flex: 1, minHeight: 0 }}>
                {isFront ? (
                  <PixelCityCanvas paused={paused} showHud={highlightContract || activeStackIdx === 3} />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: '#0e193c' }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
