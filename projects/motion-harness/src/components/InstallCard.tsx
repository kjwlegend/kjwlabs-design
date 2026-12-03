import React, { useEffect, useState } from 'react';
import { ArrowDown, Check, Copy, Info, RotateCcw } from 'lucide-react';
import { COPY, Lang } from '../i18n';

interface InstallCardProps {
  lang: Lang;
  theme?: 'light' | 'dark';
  tab?: 'agent' | 'npm';
  onTabChange?: (tab: 'agent' | 'npm') => void;
  onReplayOpening?: () => void;
  onExploreMore?: () => void;
  onToast: (msg: string) => void;
}

export const InstallCard: React.FC<InstallCardProps> = ({
  lang,
  theme = 'light',
  tab: controlledTab,
  onTabChange,
  onReplayOpening,
  onExploreMore,
  onToast,
}) => {
  const t = COPY[lang].install;
  const [innerTab, setInnerTab] = useState<'agent' | 'npm'>('agent');
  const tab = controlledTab ?? innerTab;
  const setTab = (next: 'agent' | 'npm') => {
    if (onTabChange) onTabChange(next);
    else setInnerTab(next);
  };

  const [copied, setCopied] = useState(false);
  const [showPermTip, setShowPermTip] = useState(false);
  const [revealFrac, setRevealFrac] = useState(1);

  const triggerReplayTyping = () => {
    if (onReplayOpening) {
      onReplayOpening();
      return;
    }
    setRevealFrac(0);
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1150);
      setRevealFrac(p);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') setTab('npm');
    if (e.key === 'ArrowLeft') setTab('agent');
  };

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(id);
  }, [copied]);

  const handleCopy = async () => {
    const textToCopy = tab === 'agent' ? t.fullPromptText : 'npm install -g @motionharness/cli';
    try {
      await navigator.clipboard.writeText(textToCopy);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    onToast(t.copied);
  };

  const segments = [
    { type: 'text', val: t.promptPrefix },
    { type: 'code', val: 'npm install -g @motionharness/cli' },
    { type: 'text', val: t.promptMid1 },
    { type: 'code', val: 'mh doctor' },
    { type: 'text', val: t.promptMid2 },
    { type: 'code', val: 'mh skill' },
    { type: 'text', val: t.promptMid3 },
    { type: 'code', val: 'mh studio home' },
    { type: 'text', val: t.promptEnd },
  ];
  const totalChars = segments.reduce((acc, s) => acc + s.val.length, 0);
  let remaining = Math.round(totalChars * revealFrac);

  return (
    <div className="pp-card" data-theme={theme} tabIndex={0} onKeyDown={handleKeyDown}>
      <span className="pp-corner tl" />
      <span className="pp-corner tr" />
      <span className="pp-corner bl" />
      <span className="pp-corner br" />

      <div className="pp-head">
        <span className="pp-tag">
          <span className="pp-tag-dot" />
          <span>{tab === 'agent' ? t.agentBadge : t.npmBadge}</span>
        </span>

        <div className="pp-tabs-wrap">
          <div className="pp-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'agent'}
              className={`pp-tab-btn ${tab === 'agent' ? 'is-active' : ''}`}
              onClick={() => setTab('agent')}
            >
              {t.agentTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'npm'}
              className={`pp-tab-btn ${tab === 'npm' ? 'is-active' : ''}`}
              onClick={() => setTab('npm')}
            >
              {t.npmTab}
            </button>
          </div>
          <span className="pp-kbd-hint">{t.switchHint}</span>
        </div>
      </div>

      <div className="pp-body-area">
        {tab === 'agent' ? (
          <>
            <div
              className="pp-perm-row"
              onMouseEnter={() => setShowPermTip(true)}
              onMouseLeave={() => setShowPermTip(false)}
            >
              <span>{t.permLabel}</span>
              <button
                type="button"
                className="pp-perm-info-btn"
                onClick={() => setShowPermTip((v) => !v)}
                aria-label="Permission info"
              >
                <Info size={13} />
              </button>
              {showPermTip && <div className="pp-perm-popover">{t.permTooltip}</div>}
            </div>
            <div className="pp-note">{t.agentNote}</div>
            <div className="pp-prompt-text">
              {segments.map((seg, idx) => {
                if (remaining <= 0) return null;
                const slice = seg.val.slice(0, remaining);
                remaining -= slice.length;
                return seg.type === 'code' ? (
                  <code key={idx}>{slice}</code>
                ) : (
                  <React.Fragment key={idx}>{slice}</React.Fragment>
                );
              })}
              <span className="stage-caret" style={{ height: '1em', verticalAlign: '-0.14em' }} />
            </div>
          </>
        ) : (
          <>
            <div className="pp-note">{t.npmNote1}</div>
            <div className="pp-shell-cmd">
              <div>
                <span className="prompt-dollar">$</span>
                npm install -g @motionharness/cli
              </div>
            </div>
            <div className="pp-note" style={{ marginTop: 8 }}>
              {t.npmNote2}
            </div>
            <div className="pp-shell-cmd">
              <div>
                <span className="prompt-dollar">$</span>
                mh studio home
              </div>
            </div>
          </>
        )}
      </div>

      <div className="pp-foot">
        <div className="pp-actions">
          <button
            type="button"
            className={`pp-copy-btn ${copied ? 'is-copied' : ''}`}
            onClick={handleCopy}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? t.copied : tab === 'agent' ? t.copyPrompt : t.copyCmd}</span>
          </button>
          <button
            type="button"
            className="pp-replay-btn"
            onClick={triggerReplayTyping}
            title={lang === 'zh-CN' ? '回看动画' : 'Replay opening'}
          >
            <RotateCcw size={14} />
          </button>
        </div>

        {onExploreMore && theme === 'dark' ? (
          <button type="button" className="pp-more-btn" onClick={onExploreMore}>
            <span>{lang === 'zh-CN' ? '查看更多介绍' : 'Explore Studio'}</span>
            <ArrowDown size={14} />
          </button>
        ) : (
          <div className="pp-os-list" aria-label="Supported platforms">
            <span className="pp-os-item">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                <path d="M1 2.5L7.5 1.6V7.5H1V2.5ZM8.5 1.45L15 0.5V7.5H8.5V1.45ZM1 8.5H7.5V14.4L1 13.5V8.5ZM8.5 8.5H15V15.5L8.5 14.55V8.5Z" />
              </svg>
              Windows
            </span>
            <span className="pp-os-item">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                <path d="M11.6 8.4c0-1.7 1.4-2.5 1.46-2.55-.8-1.16-2.04-1.32-2.48-1.34-1.05-.1-2.06.62-2.6.62-.54 0-1.36-.6-2.24-.58-1.15.02-2.21.67-2.8 1.7-1.2 2.08-.31 5.15.85 6.84.57.82 1.25 1.75 2.15 1.72.86-.03 1.19-.56 2.23-.56 1.04 0 1.34.56 2.25.54.93-.02 1.52-.84 2.08-1.67.66-.96.93-1.89.94-1.94-.02-.01-1.8-.69-1.8-2.78zM9.8 3.2c.48-.58.8-1.38.71-2.18-.69.03-1.52.46-2.01 1.04-.44.51-.83 1.33-.72 2.11.77.06 1.54-.39 2.02-.97z" />
              </svg>
              macOS
            </span>
            <span className="pp-os-item">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                <circle cx="8" cy="4.2" r="2.6" />
                <path d="M4.2 11.4c0-2.6 1.7-4.6 3.8-4.6s3.8 2 3.8 4.6c0 1.5-1.1 2.4-2.4 2.4h-2.8c-1.3 0-2.4-.9-2.4-2.4z" />
              </svg>
              Linux
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
