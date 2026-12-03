import React, { useState } from 'react';
import { Archive, FileCode2, FileJson, Film, FolderOpen, Music } from 'lucide-react';
import { PixelCityCanvas } from '../PixelCityCanvas';
import { Lang } from '../../i18n';

interface DemoProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

export const Demo04Export: React.FC<DemoProps> = ({ step, progress, lang, paused }) => {
  const [format, setFormat] = useState<'MP4' | 'ProRes' | 'PNG'>('MP4');
  const [quality, setQuality] = useState<'std' | 'high' | 'ultra'>('high');

  const renderPct = step === 0 ? Math.round(Math.min(100, progress * 115)) : 100;

  // Step 2: Portable .vmg package breakdown
  if (step === 2) {
    const items = [
      { icon: FileCode2, name: 'src/scene.tsx', tag: lang === 'zh-CN' ? '动画源码' : 'Source Code', col: '#ff8a4a' },
      { icon: FileJson, name: 'document.json', tag: lang === 'zh-CN' ? '参数与关键帧' : 'Params & Keyframes', col: '#4fd18b' },
      { icon: Music, name: 'assets/city + score.wav', tag: lang === 'zh-CN' ? '素材与音频' : 'Media & Audio', col: '#6cc8ff' },
    ];
    return (
      <div style={{ width: '100%', maxWidth: 660, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
        <div className="studio-win is-glow" style={{ width: '100%', padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 9, background: 'rgba(255,106,26,0.16)', border: '1px solid rgba(255,106,26,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Archive size={19} color="#ff6a1a" />
              </div>
              <div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 14, fontWeight: 600 }}>orange-district.vmg</div>
                <div style={{ fontSize: 11.5, color: 'var(--g-dim)' }}>
                  {lang === 'zh-CN' ? '可编辑工程归档 · 双击即可在 Studio 打开' : 'Portable Editable Archive · Double-click to open in Studio'}
                </div>
              </div>
            </div>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: '#4fd18b' }}>2.4 MB · VERIFIED</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {items.map((it) => {
              const Icon = it.icon;
              return (
                <div
                  key={it.name}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    background: 'var(--g-plane)',
                    border: '1px solid var(--g-line-2)',
                  }}
                >
                  <Icon size={16} color={it.col} style={{ marginBottom: 8 }} />
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11.5, color: '#fff' }}>{it.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--g-dim)', marginTop: 4 }}>{it.tag}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Step 0 & Step 1: Dark Studio Export Modal
  return (
    <div className="studio-win is-glow" style={{ width: '100%', maxWidth: 660 }}>
      <div className="studio-titlebar">
        <div style={{ display: 'flex', gap: 14 }}>
          <span style={{ color: '#fff', fontWeight: 600 }}>{lang === 'zh-CN' ? '导出设置' : 'Export Settings'}</span>
          <span>{lang === 'zh-CN' ? '最近导出' : 'Recent'}</span>
        </div>
        <span style={{ color: '#4fd18b', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4fd18b' }} />
          {step === 1
            ? lang === 'zh-CN'
              ? '同步保存 .vmg 副本'
              : 'Saving .vmg copy'
            : lang === 'zh-CN'
            ? '准备输出'
            : 'Ready'}
        </span>
      </div>

      <div style={{ padding: 16, display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 16 }}>
        {/* Left Preview & Scrubber */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>
            {lang === 'zh-CN' ? `导出 ${format}` : `Export ${format}`}
          </div>
          <div style={{ borderRadius: 7, overflow: 'hidden', border: '1px solid var(--g-line-2)', aspectRatio: '16/9' }}>
            <PixelCityCanvas paused={paused} />
          </div>
          <div>
            <div style={{ height: 4, borderRadius: 2, background: 'var(--g-raised)', overflow: 'hidden' }}>
              <div style={{ width: `${renderPct}%`, height: '100%', background: 'var(--orange)', transition: 'width 0.15s' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--g-dim)', marginTop: 6 }}>
              <span>{lang === 'zh-CN' ? '选区时长：8 秒' : 'Range: 8.0s'}</span>
              <span>{renderPct}%</span>
            </div>
          </div>
        </div>

        {/* Right Specs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 9.5, color: 'var(--g-dim)', marginBottom: 5 }}>
              01 {lang === 'zh-CN' ? '保存位置' : 'OUTPUT PATH'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 10px', borderRadius: 6, background: 'var(--g-plane)', border: '1px solid var(--g-line)', fontSize: 11.5, color: 'var(--g-ink-2)' }}>
              <FolderOpen size={13} color="#7f8085" />
              <span>{lang === 'zh-CN' ? '浏览器的下载目录' : '~/Downloads/MotionHarness'}</span>
            </div>
          </div>

          <div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 9.5, color: 'var(--g-dim)', marginBottom: 5 }}>
              02 {lang === 'zh-CN' ? '画面规格' : 'FORMAT & QUALITY'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 8 }}>
              {(['MP4', 'ProRes', 'PNG'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  style={{
                    padding: '6px 0',
                    borderRadius: 5,
                    fontFamily: 'var(--mono)',
                    fontSize: 11,
                    border: format === fmt ? '1px solid var(--orange)' : '1px solid var(--g-line-2)',
                    background: format === fmt ? 'rgba(255,106,26,0.16)' : 'var(--g-plane)',
                    color: format === fmt ? '#ffb187' : 'var(--g-ink-2)',
                  }}
                >
                  {fmt}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: 6, marginBottom: 8, fontFamily: 'var(--mono)', fontSize: 11 }}>
              <div style={{ padding: '6px 9px', borderRadius: 5, background: 'var(--g-plane)', border: '1px solid var(--g-line)', color: 'var(--g-ink)' }}>
                1920 × 1080
              </div>
              <div style={{ padding: '6px 9px', borderRadius: 5, background: 'var(--g-plane)', border: '1px solid var(--g-line)', color: 'var(--g-ink)' }}>
                30 fps
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {(
                [
                  { id: 'std', zh: '标准', en: 'Standard' },
                  { id: 'high', zh: '高质量', en: 'High' },
                  { id: 'ultra', zh: '极高质量', en: 'Ultra' },
                ] as const
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQuality(q.id)}
                  style={{
                    padding: '5px 0',
                    borderRadius: 5,
                    fontSize: 11,
                    border: quality === q.id ? '1px solid var(--orange)' : '1px solid var(--g-line)',
                    background: quality === q.id ? 'rgba(255,106,26,0.14)' : 'transparent',
                    color: quality === q.id ? '#ffb187' : 'var(--g-dim)',
                  }}
                >
                  {lang === 'zh-CN' ? q.zh : q.en}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', background: 'var(--g-plane)', borderTop: '1px solid var(--g-line)' }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, color: 'var(--g-dim)' }}>
          <strong style={{ color: '#fff' }}>{format} · 8 s</strong>
          <span style={{ marginLeft: 10 }}>1920 × 1080 · 30 fps</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <span
            style={{
              padding: '6px 11px',
              borderRadius: 6,
              fontSize: 11.5,
              border: step === 1 ? '1px solid var(--orange)' : '1px solid var(--g-line-2)',
              color: step === 1 ? '#ffb187' : 'var(--g-ink-2)',
              background: step === 1 ? 'rgba(255,106,26,0.14)' : 'transparent',
            }}
          >
            {lang === 'zh-CN' ? '保存 .vmg 副本' : 'Save .vmg'}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 13px',
              borderRadius: 6,
              fontSize: 11.5,
              fontWeight: 500,
              background: 'var(--orange)',
              color: '#fff',
            }}
          >
            <Film size={12} />
            {lang === 'zh-CN' ? '开始导出' : 'Start Export'}
          </span>
        </div>
      </div>
    </div>
  );
};
