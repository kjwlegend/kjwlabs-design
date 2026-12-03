import React, { useEffect, useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import { ActorKind, PixelCityCanvas, SceneStyle } from '../PixelCityCanvas';
import { Lang } from '../../i18n';

interface DemoProps {
  step: number;
  progress: number;
  lang: Lang;
  paused: boolean;
}

interface VersionEntry {
  id: string;
  tag: string;
  titleZh: string;
  titleEn: string;
  sourceZh: string;
  sourceEn: string;
  actor: ActorKind;
  scale: number;
  style: SceneStyle;
}

const VERSIONS: VersionEntry[] = [
  {
    id: 'v3',
    tag: 'V03',
    titleZh: '夜景换成剪纸风格',
    titleEn: 'Switch night scene to papercut',
    sourceZh: 'Agent 修改',
    sourceEn: 'Agent Edit',
    actor: 'cat',
    scale: 1.32,
    style: 'papercut',
  },
  {
    id: 'v2',
    tag: 'V02',
    titleZh: '调整主角大小',
    titleEn: 'Scale up hero actor',
    sourceZh: '界面修改',
    sourceEn: 'Studio GUI',
    actor: 'cat',
    scale: 1.32,
    style: 'pixel',
  },
  {
    id: 'v1',
    tag: 'V01',
    titleZh: '主角换成橘猫',
    titleEn: 'Replace hero with orange cat',
    sourceZh: 'Agent 修改',
    sourceEn: 'Agent Edit',
    actor: 'cat',
    scale: 1.05,
    style: 'pixel',
  },
  {
    id: 'v0',
    tag: 'V00',
    titleZh: '原始画面',
    titleEn: 'Initial Scene',
    sourceZh: 'Agent 创建',
    sourceEn: 'Initial Build',
    actor: 'girl',
    scale: 1.0,
    style: 'pixel',
  },
];

export const Demo03Versions: React.FC<DemoProps> = ({ step, progress, lang, paused }) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedIdx(null);
  }, [step]);

  // Auto selection per step
  const autoIdx =
    step === 0 ? 3 : step === 1 ? 0 : step === 2 ? 2 : progress < 0.5 ? 2 : 0;
  const activeIdx = selectedIdx ?? autoIdx;
  const activeVer = VERSIONS[activeIdx];

  const visibleList = step === 0 ? [VERSIONS[3]] : VERSIONS;

  return (
    <div style={{ width: '100%', maxWidth: 740, display: 'grid', gridTemplateColumns: '1.25fr 0.85fr', gap: 18, alignItems: 'center' }}>
      {/* Tilted Studio Preview Monitor */}
      <div className="studio-win is-glow" style={{ transform: 'rotateY(6deg) rotateX(1deg)' }}>
        <div className="studio-titlebar" style={{ padding: '7px 12px' }}>
          <span>
            <strong style={{ color: 'var(--orange)', marginRight: 8 }}>{activeVer.tag}</strong>
            {lang === 'zh-CN' ? activeVer.titleZh : activeVer.titleEn}
          </span>
          <span style={{ fontSize: 10 }}>
            {lang === 'zh-CN' ? activeVer.sourceZh : activeVer.sourceEn}
          </span>
        </div>
        <div style={{ aspectRatio: '16/9' }}>
          <PixelCityCanvas
            actor={activeVer.actor}
            actorScale={activeVer.scale}
            styleMode={activeVer.style}
            paused={paused}
          />
        </div>
      </div>

      {/* Right Version History Drawer */}
      <div className="studio-win" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--g-line)', paddingBottom: 8 }}>
          <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
            <span style={{ color: 'var(--g-dim)' }}>{lang === 'zh-CN' ? '修改单' : 'Markers'}</span>
            <span style={{ color: '#fff', fontWeight: 600, borderBottom: '2px solid var(--orange)', paddingBottom: 6, marginBottom: -9 }}>
              {lang === 'zh-CN' ? '版本' : 'Versions'}
            </span>
          </div>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--g-dim)' }}>
            {visibleList.length} {lang === 'zh-CN' ? '条' : 'REVS'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: 'var(--g-ink-2)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <History size={12} color="#ff6a1a" />
            {lang === 'zh-CN' ? '创作历史' : 'Creation History'}
          </span>
          <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 4, border: '1px solid var(--g-line-2)', color: 'var(--g-dim)' }}>
            + Checkpoint
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {visibleList.map((v) => {
            const realIdx = VERSIONS.findIndex((x) => x.id === v.id);
            const isCur = realIdx === activeIdx;
            const isRolledBack = realIdx < activeIdx;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedIdx(realIdx)}
                style={{
                  textAlign: 'left',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: isCur ? '1px solid rgba(255,106,26,0.65)' : '1px solid var(--g-line)',
                  background: isCur ? 'rgba(255,106,26,0.12)' : 'rgba(255,255,255,0.025)',
                  opacity: isRolledBack ? 0.48 : 1,
                  color: 'var(--g-ink)',
                  transition: 'all 0.2s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 500 }}>
                    <strong style={{ fontFamily: 'var(--mono)', color: isCur ? 'var(--orange)' : 'var(--g-dim)', marginRight: 6 }}>
                      {v.tag}
                    </strong>
                    {lang === 'zh-CN' ? v.titleZh : v.titleEn}
                  </span>
                  {isCur ? (
                    <span style={{ fontSize: 9.5, fontFamily: 'var(--mono)', color: '#4fd18b' }}>
                      {lang === 'zh-CN' ? '当前' : 'HEAD'}
                    </span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 9.5, color: 'var(--g-dim)' }}>
                      <RotateCcw size={10} />
                      {isRolledBack ? (lang === 'zh-CN' ? '重做到此' : 'Redo') : lang === 'zh-CN' ? '撤回至此' : 'Revert'}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 10, color: 'var(--g-dim)', marginTop: 3 }}>
                  {lang === 'zh-CN' ? v.sourceZh : v.sourceEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
